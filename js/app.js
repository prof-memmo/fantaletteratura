// Fantaletteratura Web App - Main Application Logic

document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

const STORAGE_KEY = 'fanta_state_v1';
let pendingInitialView = null;

// ── GAME MODE STATE ──────────────────────────────────────────
let currentTeamMode = 'terze';        // modalità scelta nel form "Crea Squadra"
let currentLeaderboardMode = 'terze'; // modalità selezionata nelle classifiche
window.currentAdminMode = 'terze';    // modalità selezionata nel pannello admin


async function loadGameState(specificMode = null) {
    const mode = specificMode || window.currentAdminMode || 'terze';
    
    // Pulizia sottoscrizione precedente se necessario (non implementato qui per semplicità Compat)
    fanta_db.getSnapshotSettings(mode, (state) => {
        // Fallback: se il documento specifico non esiste, proviamo quello globale per compatibilità
        if (!state && mode === 'terze') {
            fanta_db.getSnapshotSettings(null, (s) => processState(s, mode));
        } else {
            processState(state, mode);
        }
    });
}

function processState(state, mode) {
    const modeCfg = GAME_MODES[mode] || GAME_MODES.terze;
    const pool = modeCfg.authors;

    if(state) {
        // Reset completo del pool specifico prima di applicare lo stato da Firestore
        pool.forEach(a => {
            a.isPointsRevealed = false;
            a.isSchedaRevealed = false;
        });

        // Applica validazioni automatiche da Calendario Uscite
        if (window.CalendarService && typeof window.CalendarService.applyCalendarValidations === 'function') {
            window.CalendarService.applyCalendarValidations();
        }

        // Applica pointsRevealed manuali
        if(state.pointsRevealed) {
            pool.forEach(a => {
                if(state.pointsRevealed.includes(a.id)) a.isPointsRevealed = true;
            });
        }
        // Applica schedaRevealed manuali
        if(state.schedaRevealed) {
            pool.forEach(a => {
                if(state.schedaRevealed.includes(a.id)) a.isSchedaRevealed = true;
            });
        }
        
        // Retrocompatibilità
        if(state.revealedAuthors && !state.pointsRevealed) {
            pool.forEach(a => {
                if(state.revealedAuthors.includes(a.id)) {
                    a.isPointsRevealed = true;
                    a.isSchedaRevealed = true;
                }
            });
        }
        
        if (typeof populateSchede === 'function') populateSchede(mode);
        if (typeof renderAdminAutori === 'function') renderAdminAutori(mode);
        if (typeof renderNotifiche === 'function') renderNotifiche();
    }
}

async function saveGameState(specificMode = null) {
    const mode = specificMode || window.currentAdminMode || 'terze';
    const modeCfg = GAME_MODES[mode] || GAME_MODES.terze;
    const pool = modeCfg.authors;

    // Feedback visivo
    const existing = document.getElementById('save-indicator');
    if (existing) existing.remove();
    const feedback = document.createElement('div');
    feedback.id = 'save-indicator';
    feedback.style = 'position:fixed; top:20px; right:20px; background:var(--primary-color); color:var(--bg-dark); padding:10px 20px; border-radius:30px; font-weight:bold; z-index:10000; box-shadow:0 10px 30px rgba(0,0,0,0.5); font-size:0.85rem; pointer-events:none;';
    feedback.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> Salvataggio ${modeCfg.label}...`;
    document.body.appendChild(feedback);

    try {
        let ptsRevealed = pool.filter(a => a.isPointsRevealed).map(a => a.id);
        let schRevealed = pool.filter(a => a.isSchedaRevealed).map(a => a.id);
        let state = {
            pointsRevealed: ptsRevealed,
            schedaRevealed: schRevealed,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        await fanta_db.saveSettings(mode, state);
        feedback.style.background = '#4caf50';
        feedback.innerHTML = '<i class="fa-solid fa-check"></i> Salvato!';
        setTimeout(() => { if(feedback.parentNode) feedback.remove(); }, 2000);
    } catch (e) {
        console.error("Errore salvataggio:", e);
        feedback.style.background = 'var(--danger-color)';
        feedback.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Errore!';
        alert("Errore salvataggio: " + e.message);
        setTimeout(() => { if(feedback.parentNode) feedback.remove(); }, 5000);
    }
}

/* ==========================================================================
   CONTEGGIO USCITE CAMPIONATO FANTALETTERATURA (Opzione 2)
   ========================================================================== */
window.initFantaCountdown = function() {
    const pill = document.getElementById('fanta-countdown-pill');
    if (!pill) return;

    const titleEl = document.getElementById('fanta-pill-title');
    const timerValEl = document.getElementById('fanta-countdown-val');
    const iconEl = pill.querySelector('.fanta-hourglass-icon');

    let releasesSchedule = [
        { id: 'rel_1', number: 1, date: '2027-01-19T08:00:00' },
        { id: 'rel_2', number: 1, date: '2027-01-26T08:00:00' },
        { id: 'rel_3', number: 2, date: '2027-02-02T08:00:00' },
        { id: 'rel_4', number: 2, date: '2027-02-09T08:00:00' },
        { id: 'rel_5', number: 3, date: '2027-02-16T08:00:00' },
        { id: 'rel_6', number: 3, date: '2027-02-23T08:00:00' },
        { id: 'rel_7', number: 4, date: '2027-03-02T08:00:00' },
        { id: 'rel_8', number: 4, date: '2027-03-09T08:00:00' },
        { id: 'rel_9', number: 5, date: '2027-03-16T08:00:00' },
        { id: 'rel_10', number: 5, date: '2027-03-23T08:00:00' },
        { id: 'rel_11', number: 6, date: '2027-04-06T08:00:00' },
        { id: 'rel_12', number: 6, date: '2027-04-13T08:00:00' },
        { id: 'rel_13', number: 7, date: '2027-04-20T08:00:00' },
        { id: 'rel_14', number: 7, date: '2027-04-27T08:00:00' },
        { id: 'rel_15', number: 8, date: '2027-05-04T08:00:00' },
        { id: 'rel_16', number: 8, date: '2027-05-11T08:00:00' },
        { id: 'rel_17', number: 9, date: '2027-05-18T08:00:00' },
        { id: 'rel_18', number: 9, date: '2027-05-25T08:00:00' }
    ];

    function syncScheduleFromService() {
        if (window.CalendarService && typeof window.CalendarService.getReleases === 'function') {
            const rels = window.CalendarService.getReleases();
            if (rels && rels.length > 0) {
                releasesSchedule = rels.map((r, idx) => {
                    let dStr = r.effectiveDate || r.date;
                    if (dStr && dStr.length === 10) dStr += 'T08:00:00';
                    return {
                        id: r.id || `rel_${idx + 1}`,
                        number: r.groupNumber || (idx + 1),
                        date: dStr
                    };
                });
            }
        }
    }

    syncScheduleFromService();

    let timerInterval = null;

    function updateTick() {
        const now = new Date();
        let activeRelease = null;
        let isLiveNow = false;

        for (let i = 0; i < releasesSchedule.length; i++) {
            const rel = releasesSchedule[i];
            const relStart = new Date(rel.date);
            const relEnd = new Date(relStart.getTime() + 24 * 60 * 60 * 1000);

            if (now >= relStart && now < relEnd) {
                activeRelease = rel;
                isLiveNow = true;
                break;
            } else if (now < relStart) {
                activeRelease = rel;
                isLiveNow = false;
                break;
            }
        }

        if (!activeRelease) {
            const container = pill.closest('.fanta-pill-container') || pill;
            container.style.display = 'none';
            if (timerInterval) clearInterval(timerInterval);
            return;
        }

        const container = pill.closest('.fanta-pill-container') || pill;
        container.style.display = 'flex';

        if (isLiveNow) {
            pill.classList.add('is-live');
            if (titleEl) titleEl.innerHTML = `🔴 LIVE · ${activeRelease.number}ª Giornata`;
            if (timerValEl) timerValEl.textContent = 'Uscita in corso oggi!';
            if (iconEl) iconEl.className = 'fa-solid fa-satellite-dish fanta-hourglass-icon';
        } else {
            pill.classList.remove('is-live');
            if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-trophy"></i> ${activeRelease.number}ª Giornata`;
            if (iconEl) iconEl.className = 'fa-solid fa-hourglass-half fanta-hourglass-icon';

            const target = new Date(activeRelease.date);
            const diff = target - now;

            if (diff > 0) {
                const d = Math.floor(diff / (1000 * 60 * 60 * 24));
                const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                const s = Math.floor((diff % (1000 * 60)) / 1000);

                const pad = (n) => String(n).padStart(2, '0');
                if (timerValEl) {
                    timerValEl.textContent = `${pad(d)}g : ${pad(h)}h : ${pad(m)}m : ${pad(s)}s`;
                }
            }
        }
    }

    const db = window.db || window.fbDb || (typeof firebase !== 'undefined' && firebase.firestore ? firebase.firestore() : null);
    if (db) {
        try {
            db.collection('fanta_calendar').doc('releases_config').onSnapshot(() => {
                syncScheduleFromService();
                updateTick();
            }, (err) => {
                console.warn("Fanta countdown offline:", err);
                updateTick();
            });
        } catch(e) {
            updateTick();
        }
    } else {
        updateTick();
    }

    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(updateTick, 1000);
    updateTick();
};

function initApp() {
    // Visibilità immediata — previene la schermata grigia nella HOME
    // Nel pannello admin aspettiamo la verifica di checkLoginSession per sicurezza
    const isLoginPage = window.location.pathname.includes('admin.html');
    const _c = document.getElementById('app-container');
    if (_c && !isLoginPage) _c.style.display = 'block';

    // Migrazione unica per pulire fanta_seen_schede inquinato dal vecchio bug di auto-lettura in background
    if (!localStorage.getItem('fanta_seen_schede_migrated_v3')) {
        localStorage.removeItem('fanta_seen_schede');
        localStorage.setItem('fanta_seen_schede_migrated_v3', 'true');
        console.log("Migration: cleared old fanta_seen_schede auto-read pollution.");
    }

    // Riconoscimento automatico codice classe da URL (SSO dal portale)
    try {
        const urlParams = new URLSearchParams(window.location.search);
        const urlClass = (urlParams.get('class') || urlParams.get('classe') || urlParams.get('code') || '').trim().toUpperCase();
        if (urlClass) {
            localStorage.setItem('hub_user_class', urlClass);
            localStorage.setItem('pm_student_class', urlClass);
            localStorage.setItem('fanta_active_team_code', urlClass);
        }
    } catch(eParam) {
        console.warn("Class param parsing:", eParam);
    }

    // Inizializza Countdown Campionato
    if (window.initFantaCountdown) {
        window.initFantaCountdown();
    }

    // Sottoscrivi real-time a tutti i campionati per raccogliere notifiche e schede in tempo reale
    loadGameState('terze');
    loadGameState('seconde');
    loadGameState('avanzato');

    // 1. Navigation setup
    setupNavigation();
    
    // Inizializzazione Regolamento Dinamico Centralizzato
    if (window.RulesService) {
        window.RulesService.init();
        window.RulesService.subscribe(() => {
            const pubContainer = document.getElementById('view-regolamento-content');
            if (pubContainer && document.getElementById('view-regolamento') && document.getElementById('view-regolamento').classList.contains('active')) {
                window.RulesService.renderPublicView('view-regolamento-content');
            }
            const docContainer = document.getElementById('docente-regolamento-container');
            if (docContainer && document.getElementById('tab-docente-regolamento') && document.getElementById('tab-docente-regolamento').style.display !== 'none') {
                window.RulesService.renderDocenteTab('docente-regolamento-container');
            }
        });
    }
    
    // 2. Data Initialization
    populateAuthorSelects(window.currentAdminMode || 'terze');
    populateSchede(window.currentAdminMode || 'terze');
    
    // 3. Event Listeners
    setupBudgetCalculator();
    setupAdminPanel();
    setupTeamSave();
    
    checkLoginSession();
    
    // Check hash for direct navigation from external pages (like admin)
    if (window.location.hash) {
        const viewId = window.location.hash.substring(1);
        if (document.getElementById(viewId)) {
            pendingInitialView = viewId;
        }
    }
    
    // Handle browser back button (popstate mapping to hash changes)
    window.addEventListener('popstate', (e) => {
        if(window.location.hash) {
            const viewId = window.location.hash.substring(1);
            if(document.getElementById(viewId)) {
                navigateTo(viewId, false);
            }
        } else {
            navigateTo('view-welcome', false);
        }
    });
    
    console.log("App Initialized successfully!");
}

/* =========================================
   NAVIGATION & VIEW ROUTING
========================================= */

/* =========================================
   TEAM CREATION & BUDGET (CORE LOGIC)
   - Avatars Modal Selection
========================================= */
const MAX_BUDGET = 20000;
let teamSelection = { 1: null, 2: null, 3: null, 4: null, 5: null };
let activeSlot = null;

/* ─────────────────────────────────────────────────────────────
   GAME MODE SELECTION (team registration)
───────────────────────────────────────────────────────────── */
function selectTeamMode(modeId) {
    if (window.draftingTeamId && window.draftingTeamMode && modeId !== window.draftingTeamMode) {
        console.warn("Campionato blindato dal docente per questa squadra:", window.draftingTeamMode);
        return;
    }

    const mode = GAME_MODES[modeId];
    if (!mode) return;

    // If mode not available → show WIP modal and abort
    if (!mode.available) {
        openWipModal(`La modalità <strong>${mode.label}</strong> non è ancora disponibile. Stiamo preparando gli autori!`);
        return;
    }

    currentTeamMode = modeId;
    window.currentTeamMode = modeId;

    // Update button styles
    const colorClassMap = { terze: 'active-green', seconde: 'active-orange', avanzato: 'active-gold' };
    ['terze', 'seconde', 'avanzato'].forEach(id => {
        const btn = document.getElementById('mode-btn-' + id);
        if (btn) {
            btn.classList.remove('active-green', 'active-orange', 'active-gold');
            if (id === modeId) btn.classList.add(colorClassMap[id]);
        }
    });

    // Show budget bar and author slots
    const budgetContainer = document.getElementById('budget-container');
    const slotsSection = document.getElementById('author-slots-section');
    if (budgetContainer) budgetContainer.style.display = 'block';
    if (slotsSection) slotsSection.style.display = 'block';

    // Reset any previous selection
    teamSelection = { 1: null, 2: null, 3: null, 4: null, 5: null };
    renderRosterSlots();
    calculateBudget();

    // Re-populate author grid for this mode
    populateAuthorSelects(modeId);
}

/* ─────────────────────────────────────────────────────────────
   LEADERBOARD MODE SELECTION
───────────────────────────────────────────────────────────── */
let currentLeaderboardTarget = 'scuola';

window.selectLeaderboardTarget = function(target) {
    currentLeaderboardTarget = target || 'scuola';
    const btnScuola = document.getElementById('lb-target-scuola');
    const btnViandante = document.getElementById('lb-target-viandante');
    const btnMissioni = document.getElementById('lb-btn-missioni');
    const btnMinigiochi = document.getElementById('lb-btn-minigiochi');

    if (btnScuola && btnViandante) {
        if (currentLeaderboardTarget === 'scuola') {
            btnScuola.classList.remove('btn-secondary');
            btnScuola.style.background = 'var(--primary-color)';
            btnScuola.style.opacity = '1';
            btnViandante.classList.add('btn-secondary');
            btnViandante.style.background = 'transparent';
            btnViandante.style.opacity = '0.75';
            if (btnMissioni) btnMissioni.style.display = 'block';
            if (btnMinigiochi) btnMinigiochi.style.display = 'none';
        } else {
            btnViandante.classList.remove('btn-secondary');
            btnViandante.style.background = '#8b5cf6';
            btnViandante.style.opacity = '1';
            btnScuola.classList.add('btn-secondary');
            btnScuola.style.background = 'transparent';
            btnScuola.style.opacity = '0.75';
            if (btnMissioni) btnMissioni.style.display = 'none';
            if (btnMinigiochi) btnMinigiochi.style.display = 'block';
        }
    }

    if (currentLeaderboardMode) {
        selectLeaderboardMode(currentLeaderboardMode);
    }
};

function selectLeaderboardMode(modeId) {
    const mode = GAME_MODES[modeId];
    if (!mode) return;
    
    if (!mode.available) {
        openWipModal(`La classifica <strong>${mode.label}</strong> non è ancora disponibile. Stiamo preparando gli autori!`);
        return;
    }

    currentLeaderboardMode = modeId;

    // Update tab styles
    const colorClassMap = { terze: 'active-green', seconde: 'active-orange', avanzato: 'active-gold' };
    ['terze', 'seconde', 'avanzato'].forEach(id => {
        const tab = document.getElementById('lb-tab-' + id);
        if (tab) {
            tab.classList.remove('active-green', 'active-orange', 'active-gold');
            if (id === modeId) tab.classList.add(colorClassMap[id]);
        }
    });

    // Show type buttons and update styling
    const typeDiv = document.getElementById('lb-type-buttons');
    if (typeDiv) typeDiv.style.display = 'flex';

    // Update button colors based on mode
    const btnColor = mode.colorPrimary;
    ['lb-btn-autori','lb-btn-missioni','lb-btn-minigiochi','lb-btn-globale'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) btn.style.background = btnColor + ' !important';
    });

    // Toggle missioni vs minigiochi in base al target
    const btnMissioni = document.getElementById('lb-btn-missioni');
    const btnMinigiochi = document.getElementById('lb-btn-minigiochi');
    if (currentLeaderboardTarget === 'viandante') {
        if (btnMissioni) btnMissioni.style.display = 'none';
        if (btnMinigiochi) btnMinigiochi.style.display = 'block';
    } else {
        if (btnMissioni) btnMissioni.style.display = 'block';
        if (btnMinigiochi) btnMinigiochi.style.display = 'none';
    }

    // Update label
    const label = document.getElementById('lb-mode-selected-label');
    const targetTxt = currentLeaderboardTarget === 'viandante' ? '🧭 Campionato Viandanti' : '🏫 Campionato Scuole';
    if (label) label.textContent = `${targetTxt} — ${mode.emoji} ${mode.label}`;
}


function renderRosterSlots() {
    const container = document.getElementById('roster-slots-grid');
    const countSpan = document.getElementById('roster-count');
    if (!container) return;

    const modeKey = currentTeamMode || 'terze';
    const modeCfg = GAME_MODES[modeKey] || GAME_MODES.terze;
    const pool = modeCfg.authors || AUTHORS;
    const currency = modeCfg.currencyLabel || 'lire';

    let filledCount = 0;
    let html = '';

    for (let slot = 1; slot <= 5; slot++) {
        const authorId = teamSelection[slot];
        if (authorId) {
            filledCount++;
            const author = pool.find(a => a.id === authorId) || { name: 'Autore', cost: 0, image: '' };
            const price = (author.cost || author.points || 0).toLocaleString();
            html += `
                <div class="roster-slot-card filled">
                    <button class="slot-remove-btn" onclick="removeAuthorFromSlot(${slot})" title="Rimuovi ${author.name}">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                    <img src="${author.image || 'assets/avatar-default.png'}" alt="${author.name}" class="slot-thumb">
                    <div class="slot-author-name" title="${author.name}">${author.name}</div>
                    <div class="slot-author-cost">${price} ${currency}</div>
                </div>
            `;
        } else {
            html += `
                <div class="roster-slot-card empty">
                    <div class="slot-empty-icon"><i class="fa-regular fa-star"></i></div>
                    <div class="slot-empty-title">${slot}ª Star</div>
                </div>
            `;
        }
    }

    container.innerHTML = html;
    if (countSpan) countSpan.textContent = filledCount;
}

function updateAuthorCardsSelection() {
    const selectedIds = Object.values(teamSelection).filter(val => val !== null);
    document.querySelectorAll('#author-grid .author-card').forEach(card => {
        const id = card.dataset.id;
        if (selectedIds.includes(id)) {
            card.classList.add('is-selected');
        } else {
            card.classList.remove('is-selected');
        }
    });
}

function toggleAuthorSelection(authorId, modeId) {
    const modeKey = modeId || currentTeamMode || 'terze';
    const modeCfg = GAME_MODES[modeKey] || GAME_MODES.terze;
    const pool = modeCfg.authors || AUTHORS;
    const author = pool.find(a => a.id === authorId);

    // Controlla se l'autore è Fuori Mercato
    const isFuoriMercato = Boolean(
        author && (
            author.isPointsRevealed === true ||
            (window.CalendarService && typeof window.CalendarService.isAuthorReleased === 'function' && window.CalendarService.isAuthorReleased(authorId))
        )
    );
    
    // Check if already selected -> remove
    for (let slot = 1; slot <= 5; slot++) {
        if (teamSelection[slot] === authorId) {
            teamSelection[slot] = null;
            renderRosterSlots();
            updateAuthorCardsSelection();
            calculateBudget();
            return;
        }
    }

    // Se l'autore è fuori mercato, impedisce l'acquisto e apre la scheda didattica
    if (isFuoriMercato) {
        if (typeof window.openAuthorSchedaModal === 'function') {
            window.openAuthorSchedaModal(authorId, modeKey);
        }
        return;
    }

    // Not selected -> find first available slot
    let freeSlot = null;
    for (let slot = 1; slot <= 5; slot++) {
        if (!teamSelection[slot]) {
            freeSlot = slot;
            break;
        }
    }

    if (!freeSlot) {
        alert("Hai già selezionato tutte le 5 Star! Clicca su una Star nel pannello in alto (✕) per sostituirla.");
        return;
    }

    teamSelection[freeSlot] = authorId;
    renderRosterSlots();
    updateAuthorCardsSelection();
    calculateBudget();
}

function removeAuthorFromSlot(slot) {
    teamSelection[slot] = null;
    renderRosterSlots();
    updateAuthorCardsSelection();
    calculateBudget();
}

// Global hook for external callers (e.g. LIM / draft)
window.updateSlotsUI = function() {
    renderRosterSlots();
    updateAuthorCardsSelection();
};

function populateAuthorSelects(modeId) {
    const grid = document.getElementById('author-grid');
    if(!grid) return;

    // Assicura l'applicazione delle validazioni del calendario prima del rendering
    if (window.CalendarService && typeof window.CalendarService.applyCalendarValidations === 'function') {
        window.CalendarService.applyCalendarValidations();
    }

    // Determine which author pool to use
    const modeKey = modeId || currentTeamMode || 'terze';
    const modeCfg = GAME_MODES[modeKey] || GAME_MODES.terze;
    const pool = modeCfg.authors || AUTHORS;
    const currency = modeCfg.currencyLabel || 'lire';
    
    grid.innerHTML = '';
    // Sort by cost or points descending
    const sortedAuthors = [...pool].sort((a, b) => (b.cost || b.points || 0) - (a.cost || a.points || 0));

    // Controllo fine stagione: quanti autori sono ancora acquistabili
    const availableAuthorsCount = sortedAuthors.filter(a => !(
        a.isPointsRevealed === true ||
        (window.CalendarService && typeof window.CalendarService.isAuthorReleased === 'function' && window.CalendarService.isAuthorReleased(a.id))
    )).length;

    let warningBanner = document.getElementById('season-end-warning');
    if (availableAuthorsCount < 5) {
        if (!warningBanner) {
            warningBanner = document.createElement('div');
            warningBanner.id = 'season-end-warning';
            warningBanner.style.cssText = 'background: rgba(220, 53, 69, 0.2); border: 1px solid #e63946; color: #ffccd2; padding: 12px 16px; border-radius: 10px; margin-bottom: 15px; font-size: 0.9rem; text-align: center; box-shadow: 0 4px 15px rgba(0,0,0,0.4);';
            grid.parentNode.insertBefore(warningBanner, grid);
        }
        warningBanner.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> <strong>Attenzione (Fine Stagione):</strong> Restano solo <strong>${availableAuthorsCount}</strong> autori disponibili all'acquisto per questo campionato. Non è più possibile formare una rosa completa da 5. Contatta il docente o l'amministratore.`;
        warningBanner.style.display = 'block';
    } else if (warningBanner) {
        warningBanner.style.display = 'none';
    }
    
    sortedAuthors.forEach(author => {
        const isFuoriMercato = Boolean(
            author.isPointsRevealed === true ||
            (window.CalendarService && typeof window.CalendarService.isAuthorReleased === 'function' && window.CalendarService.isAuthorReleased(author.id))
        );

        const card = document.createElement('div');
        const isInternationalClass = author.isInternational ? 'card-international' : '';
        const fuoriMercatoClass = isFuoriMercato ? 'card-fuori-mercato' : '';
        
        card.className = `author-card glass ${isInternationalClass} ${fuoriMercatoClass}`.trim();
        card.dataset.id = author.id;
        const price = (author.cost || author.points || 0).toLocaleString();
        
        if (isFuoriMercato) {
            card.innerHTML = `
                <div class="fuori-mercato-badge">
                    <span class="badge-title"><i class="fa-solid fa-lock"></i> FUORI MERCATO</span>
                    <span class="badge-sub">Disponibile nella prossima stagione</span>
                </div>
                <div class="author-image-wrapper">
                    <img src="${author.image}" alt="${author.name}">
                </div>
                <div class="author-name" style="font-family: var(--font-heading); font-weight:bold; font-size:1.05rem; margin-bottom:4px;">${author.name}</div>
                <div class="price-tag text-primary" style="font-size:0.85rem; font-weight:700;">${price} ${currency}</div>
                <div class="fuori-mercato-didattica-hint"><i class="fa-solid fa-book-open"></i> Consulta scheda</div>
            `;
            
            card.addEventListener('click', () => {
                if (typeof window.openAuthorSchedaModal === 'function') {
                    window.openAuthorSchedaModal(author.id, modeKey);
                }
            });
        } else {
            card.innerHTML = `
                <div class="author-check-badge"><i class="fa-solid fa-check"></i></div>
                <div class="author-image-wrapper">
                    <img src="${author.image}" alt="${author.name}">
                </div>
                <div class="author-name" style="font-family: var(--font-heading); font-weight:bold; font-size:1.05rem; color:#f5c53c; margin-bottom:4px;">${author.name}</div>
                <div class="text-primary" style="font-size:0.85rem; font-weight:700;">${price} ${currency}</div>
            `;
            
            card.addEventListener('click', () => {
                toggleAuthorSelection(author.id, modeKey);
            });
        }

        grid.appendChild(card);
    });

    // Search filter
    const searchInput = document.getElementById('search-author');
    if (searchInput) {
        const newInput = searchInput.cloneNode(true);
        searchInput.parentNode.replaceChild(newInput, searchInput);
        newInput.value = '';
        newInput.addEventListener('input', () => {
            const q = newInput.value.toLowerCase().trim();
            document.querySelectorAll('#author-grid .author-card').forEach(card => {
                const nameDiv = card.querySelector('.author-name');
                const name = nameDiv ? nameDiv.textContent.toLowerCase() : '';
                card.style.display = name.includes(q) ? '' : 'none';
            });
        });
    }

    renderRosterSlots();
    updateAuthorCardsSelection();
}

function setupBudgetCalculator() {
    calculateBudget();
}

function calculateBudget() {
    const budgetBar = document.getElementById('budget-bar');
    const budgetText = document.getElementById('budget-text');
    const budgetStatus = document.getElementById('budget-status');

    if(!budgetBar) return;

    // Use current mode or default to 'terze'
    const modeId = currentTeamMode || 'terze';
    const modeCfg = GAME_MODES[modeId] || GAME_MODES.terze;
    const pool = modeCfg.authors || AUTHORS;
    const totalBudget = modeCfg.budget || 20000;
    const currency = modeCfg.currencyLabel || 'lire';

    let spent = 0;
    
    Object.values(teamSelection).forEach(authorId => {
        if(authorId) {
            const author = pool.find(a => a.id === authorId);
            if(author) {
                // Support both 'cost' (legacy) and 'points' (new)
                spent += (author.cost || author.points || 0);
            }
        }
    });

    const remaining = totalBudget - spent;
    
    // Update Text
    if(budgetText) {
        if(remaining >= 0) {
            budgetText.textContent = `${remaining.toLocaleString()} ${currency}`;
        } else {
            budgetText.textContent = "BUDGET SUPERATO";
        }
    }

    if(budgetStatus) {
        if(remaining >= 0) {
            budgetStatus.textContent = `Hai ancora ${remaining.toLocaleString()} ${currency} da spendere!`;
            budgetStatus.style.color = "inherit";
        } else {
            budgetStatus.textContent = `Sei fuori budget di ${Math.abs(remaining).toLocaleString()} ${currency}!`;
            budgetStatus.style.color = "var(--danger-color)";
        }
    }

    // Update Progress Bar
    if(budgetBar) {
        const percent = Math.min((spent / totalBudget) * 100, 100);
        budgetBar.style.width = `${percent}%`;
        
        if (spent > totalBudget) {
            budgetBar.classList.add('over');
            budgetBar.style.background = 'var(--danger-color)';
        } else {
            budgetBar.classList.remove('over');
            budgetBar.style.background = 'var(--primary-color)';
        }
    }

    const budgetBadge = document.getElementById('budget-badge');
    if (budgetBadge) {
        if (spent > totalBudget) {
            budgetBadge.classList.add('over');
        } else {
            budgetBadge.classList.remove('over');
        }
    }

    // Update Save Team Button
    const saveBtn = document.getElementById('btn-save-team');
    if (saveBtn) {
        let allSlotsFilled = true;
        for (let i = 1; i <= 5; i++) {
            if (!teamSelection[i]) {
                allSlotsFilled = false;
                break;
            }
        }
        if (allSlotsFilled && remaining >= 0) {
            saveBtn.disabled = false;
            saveBtn.style.opacity = '1';
            saveBtn.style.cursor = 'pointer';
        } else {
            // Manteniamo il pulsante cliccabile (senza disabled HTML bloccante)
            // in modo che se l'utente clicca riceva l'alert esplicito con la guida su cosa manca
            saveBtn.disabled = false;
            saveBtn.style.opacity = '0.65';
            saveBtn.style.cursor = 'pointer';
        }
    }

    // Salvagente Locale: auto-salvataggio della bozza in tempo reale
    if (typeof saveDraftSelectionToLocalStorage === 'function') {
        saveDraftSelectionToLocalStorage();
    }
}

// ── SALVAGENTE LOCALE ANTI-PERDITA DATI (DRAFT BOZZA) ───────
function saveDraftSelectionToLocalStorage() {
    try {
        const teamKey = window.draftingTeamId ? ('fanta_draft_' + window.draftingTeamId) : 'fanta_draft_temp';
        const hasAnySelection = Object.values(teamSelection).some(a => a !== null);
        if (hasAnySelection) {
            localStorage.setItem(teamKey, JSON.stringify(teamSelection));
        } else {
            localStorage.removeItem(teamKey);
        }
    } catch(e) {}
}

function restoreDraftSelectionFromLocalStorage() {
    try {
        const teamKey = window.draftingTeamId ? ('fanta_draft_' + window.draftingTeamId) : 'fanta_draft_temp';
        const saved = localStorage.getItem(teamKey);
        if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed && typeof parsed === 'object') {
                teamSelection = { 1: null, 2: null, 3: null, 4: null, 5: null, ...parsed };
                renderRosterSlots();
                updateAuthorCardsSelection();
                calculateBudget();
            }
        }
    } catch(e) {}
}

function clearDraftSelectionFromLocalStorage() {
    try {
        const teamKey = window.draftingTeamId ? ('fanta_draft_' + window.draftingTeamId) : 'fanta_draft_temp';
        localStorage.removeItem(teamKey);
        localStorage.removeItem('fanta_draft_temp');
    } catch(e) {}
}

// ── SPOSTAMENTO STUDENTI ────────────────────────────────────
window.apriSpostaStudente = async function(studentEmail, currentTeamId, currentTeamName) {
    const modal = document.getElementById('modal-sposta-studente');
    if (!modal) return;

    document.getElementById('sposta-studente-email').value = studentEmail;
    document.getElementById('sposta-studente-nome').textContent =
        `Studente: ${studentEmail} — attualmente in: ${currentTeamName}`;

    // Popola select con tutte le altre squadre
    const allTeams = await getAllTeams();
    const select = document.getElementById('sposta-studente-select');
    select.innerHTML = allTeams
        .filter(t => t.id !== currentTeamId)
        .map(t => `<option value="${t.id}" data-code="${t.joinCode || ''}">${t.name} (${t.classe || ''})</option>`)
        .join('');

    modal.style.display = 'flex';
};

window.confermaSposta = async function() {
    const email = document.getElementById('sposta-studente-email').value;
    const select = document.getElementById('sposta-studente-select');
    const newTeamId = select.value;
    const newTeamCode = select.selectedOptions[0]?.dataset.code || '';
    if (!newTeamId) { alert('Seleziona una squadra di destinazione.'); return; }

    try {
        const destMembers = await fanta_db.getStudentsInTeam(newTeamId);
        if (destMembers.length >= 5) {
            alert(`Impossibile spostare lo studente: la squadra di destinazione ha già raggiunto la capienza massima (${destMembers.length}/5).`);
            return;
        }

        await fanta_db.moveStudent(email, newTeamId, newTeamCode);
        document.getElementById('modal-sposta-studente').style.display = 'none';
        alert('Studente spostato con successo!');
        if (window.location.pathname.includes('admin.html')) {
            if (typeof window.renderAdminSquadre === 'function') window.renderAdminSquadre();
        } else {
            if (typeof renderProfilo === 'function') renderProfilo();
        }
    } catch (e) {
        console.error(e);
        alert('Errore durante lo spostamento: ' + e.message);
    }
};


/* =========================================
   LEADERBOARDS DINAMICHE
========================================= */
async function showLeaderboard(type) {
    const listContainer = document.getElementById('leaderboard-list');
    const title = document.getElementById('leaderboard-title');
    listContainer.innerHTML = '<p class="text-center">Caricamento classifica...</p>';

    const target = currentLeaderboardTarget || 'scuola';
    const isViandanteTarget = target === 'viandante';
    const targetBadge = isViandanteTarget
        ? '<span class="badge" style="background:#8b5cf6; color:#fff; font-size:0.75rem; margin-left:8px; padding:4px 8px; border-radius:12px; font-weight:700;">🧭 Viandanti</span>'
        : '<span class="badge" style="background:var(--primary-color); color:#fff; font-size:0.75rem; margin-left:8px; padding:4px 8px; border-radius:12px; font-weight:700;">🏫 Scuole</span>';

    // Determine current mode
    const modeId = currentLeaderboardMode || 'terze';
    const mode = GAME_MODES[modeId];
    const modeBadge = (type !== 'nazionale' && mode) ? `<span class="mode-badge ${mode.colorClass}" style="font-size:0.75rem; margin-left:8px;">${mode.emoji} ${mode.shortLabel}</span>` : '';

    const allDbTeams = await getAllTeams();
    
    // Filtro rigoroso su target (scuola vs viandante)
    let filteredTeams = allDbTeams.filter(t => (t.teamType || 'scuola') === target);
    if (type !== 'nazionale') {
        filteredTeams = filteredTeams.filter(t => (t.mode || 'terze') === modeId);
    }
    listContainer.innerHTML = '';

    // Calcola punteggi
    let calculated = filteredTeams.map(team => {
        const teamModeKey = team.mode || 'terze';
        const teamModeCfg = GAME_MODES[teamModeKey] || GAME_MODES.terze;
        const teamPool = (teamModeCfg && teamModeCfg.authors) ? teamModeCfg.authors : AUTHORS;

        let authPoints = 0;
        if (team.authors && Array.isArray(team.authors)) {
            team.authors.forEach(aid => {
                const author = teamPool.find(a => a.id === aid);
                if (author && author.isPointsRevealed) {
                    authPoints += (author.points || 0);
                }
            });
        }

        const missionPoints = (team.missionsCompleted || 0) * 5;
        const minigamePts = (team.minigamePoints || 0);
        const displayName = isViandanteTarget 
            ? `${team.name} <small style="color:var(--text-muted); font-size:0.8rem;">(Viandante)</small>`
            : `${team.name} ${team.classe ? '(' + team.classe + ')' : ''}`;

        return {
            team: displayName,
            autori: authPoints,
            missioni: missionPoints,
            minigiochi: minigamePts,
            totale: isViandanteTarget ? (authPoints + minigamePts) : (authPoints + missionPoints),
            mode: teamModeKey,
            modeInfo: teamModeCfg
        };
    });

    let data = [];
    if (type === 'nazionale') {
        title.innerHTML = `🇮🇹 Classifica Globale Nazionale ${targetBadge}`;
        calculated.sort((a,b) => b.totale - a.totale);
        data = calculated.map((t, idx) => ({ 
            rank: idx+1, 
            team: t.team + (t.modeInfo ? ` <span class="mode-badge ${t.modeInfo.colorClass}" style="font-size:0.7rem; padding:2px 6px;">${t.modeInfo.emoji}</span>` : ''), 
            points: t.totale 
        }));
    } else if (type === 'globale') {
        title.innerHTML = 'Classifica <span class="text-primary">Globale</span>' + modeBadge + targetBadge;
        calculated.sort((a,b) => b.totale - a.totale);
        data = calculated.map((t, idx) => ({ rank: idx+1, team: t.team, points: t.totale }));
    } else if (type === 'autori') {
        title.innerHTML = 'Classifica <span class="text-primary">Autori</span>' + modeBadge + targetBadge;
        calculated.sort((a,b) => b.autori - a.autori);
        data = calculated.map((t, idx) => ({ rank: idx+1, team: t.team, points: t.autori }));
    } else if (type === 'missioni') {
        title.innerHTML = 'Classifica <span class="text-primary">Missioni Didattiche</span>' + modeBadge + targetBadge;
        calculated.sort((a,b) => b.missioni - a.missioni);
        data = calculated.map((t, idx) => ({ rank: idx+1, team: t.team, points: t.missioni }));
    } else if (type === 'minigiochi') {
        title.innerHTML = 'Classifica <span class="text-primary">Minigiochi</span>' + modeBadge + targetBadge;
        calculated.sort((a,b) => b.minigiochi - a.minigiochi);
        data = calculated.map((t, idx) => ({ rank: idx+1, team: t.team, points: t.minigiochi }));
    }

    if (data.length === 0) {
        listContainer.innerHTML = `<p class="text-muted" style="text-align:center; padding:20px;"><i>Nessuna squadra registrata per questa graduatoria.</i></p>`;
    } else {
        data.forEach(item => {
            const template = `
                <div class="rank-item">
                    <div class="rank-num">${item.rank}</div>
                    <div class="rank-name">${item.team}</div>
                    <div class="rank-points">${item.points} pt</div>
                </div>
            `;
            listContainer.insertAdjacentHTML('beforeend', template);
        });
    }

    navigateTo('view-classifica-dettaglio');
}

/* =========================================
   SCHEDE DIARIO
========================================= */
window.openAuthorSchedaModal = function(authorId, modeKey = null) {
    const mode = modeKey || currentTeamMode || 'terze';
    const pool = (GAME_MODES[mode] && GAME_MODES[mode].authors) ? GAME_MODES[mode].authors : AUTHORS;
    let author = pool.find(a => a.id === authorId);
    
    if (!author || !author.schedaHTML) return;

    if (window.LiveEditor && typeof window.LiveEditor.apply === 'function') {
        author = window.LiveEditor.apply(`author_${author.id}`, author);
    }

    const editBtn = (window.LiveEditor && typeof window.LiveEditor.renderBtn === 'function')
        ? window.LiveEditor.renderBtn(`author_${author.id}`, { name: author.name, schedaHTML: author.schedaHTML })
        : '';

    document.getElementById('scheda-autore-title').innerHTML = `Scheda di <strong>${author.name}</strong> ${editBtn}`;
    document.getElementById('scheda-autore-content').innerHTML = `
        <div style="text-align:center; margin-bottom:15px;">
            <img src="${author.image}" onclick="if(window.openImageModal) window.openImageModal('${author.image}')" style="width:80px; height:80px; border-radius:50%; object-fit:cover; background:#fff; cursor:pointer; border: 2px solid var(--accent-gold); box-shadow: 0 4px 10px rgba(0,0,0,0.3); transition: transform 0.2s;" onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'" title="Clicca per ingrandire">
        </div>
        <div style="font-size:0.95rem; line-height:1.6; color:#e0e0e0; margin-bottom:10px;">${author.schedaHTML}</div>
    `;
    document.getElementById('scheda-autore-modal').style.display = 'block';
};

window.openImageModal = function(src) {
    const modal = document.createElement('div');
    modal.style.position = 'fixed';
    modal.style.top = '0';
    modal.style.left = '0';
    modal.style.width = '100%';
    modal.style.height = '100%';
    modal.style.backgroundColor = 'rgba(0,0,0,0.85)';
    modal.style.display = 'flex';
    modal.style.justifyContent = 'center';
    modal.style.alignItems = 'center';
    modal.style.zIndex = '3000';
    modal.style.cursor = 'zoom-out';
    
    const img = document.createElement('img');
    img.src = src;
    img.style.maxWidth = '90%';
    img.style.maxHeight = '90%';
    img.style.borderRadius = '15px';
    img.style.boxShadow = '0 10px 30px rgba(0,0,0,0.8)';
    img.style.objectFit = 'contain';
    img.style.backgroundColor = '#fff';
    
    modal.appendChild(img);
    document.body.appendChild(modal);
    
    modal.onclick = function() {
        document.body.removeChild(modal);
    };
};

window.currentSchedeMode = 'terze';

window.switchSchedeMode = function(modeKey) {
    window.currentSchedeMode = modeKey || 'terze';
    populateSchede(window.currentSchedeMode);
};

function populateSchede(modeId = null) {
    const grid = document.getElementById('schede-grid');
    if(!grid) return;
    
    // Assicura l'applicazione delle validazioni del calendario prima del rendering
    if (window.CalendarService && typeof window.CalendarService.applyCalendarValidations === 'function') {
        window.CalendarService.applyCalendarValidations();
    }

    const modeKey = modeId || window.currentSchedeMode || currentTeamMode || 'terze';
    window.currentSchedeMode = modeKey;

    // Aggiorna stato attivo dei pulsanti tab
    document.querySelectorAll('.schede-tab-btn').forEach(btn => {
        btn.classList.remove('active');
        btn.style.background = '';
        btn.style.color = '';
        btn.style.borderColor = '';
    });
    const activeBtn = document.getElementById(`schede-tab-${modeKey}`);
    if (activeBtn) {
        activeBtn.classList.add('active');
        activeBtn.style.background = 'var(--primary-color)';
        activeBtn.style.color = 'var(--bg-dark)';
        activeBtn.style.borderColor = 'var(--primary-color)';
    }

    grid.innerHTML = '';

    const modeCfg = GAME_MODES[modeKey] || GAME_MODES.terze;
    const pool = modeCfg.authors || AUTHORS;
    const revealedAuthors = pool.filter(a => a.isSchedaRevealed);

    if(revealedAuthors.length === 0) {
        let dateMsg = "I professori le pubblicheranno a breve!";
        if (modeKey === 'terze') {
            dateMsg = "Prima uscita in programma per Martedì 13 Ottobre 2026 (Foscolo, Manzoni, Leopardi).";
        } else if (modeKey === 'avanzato') {
            dateMsg = "Prima uscita in programma per Martedì 13 Ottobre 2026 con gli autori internazionali.";
        }
        
        grid.innerHTML = `
            <div class="glass" style="grid-column: 1/-1; text-align: center; padding: 30px 20px; border-radius: 14px; border: 1px dashed rgba(255,255,255,0.15);">
                <i class="fa-solid fa-hourglass-half" style="font-size: 2rem; color: var(--accent-gold); margin-bottom: 12px; display: block;"></i>
                <div style="font-weight: 700; font-size: 1.05rem; margin-bottom: 6px; color: #fff;">In attesa della prima scheda per questo campionato</div>
                <div class="text-muted" style="font-size: 0.88rem; max-width: 500px; margin: 0 auto;">${dateMsg}</div>
            </div>
        `;
        return;
    }

    revealedAuthors.forEach(author => {
        let content = '';
        let onclickAttr = '';

        if (author.schedaHTML) {
            onclickAttr = `onclick="openAuthorSchedaModal('${author.id}', '${modeKey}')"`;
            content = `<button class="btn btn-secondary" style="padding: 5px 12px; font-size: 0.72rem; width: 100%; border-radius: 12px; margin: 0; pointer-events: none;"><i class="fa-solid fa-eye"></i> Apri Scheda</button>`;
        } else {
            onclickAttr = `onclick="window.open('schede/${author.id}.pdf', '_blank')"`;
            content = `<button class="btn" style="padding: 5px 12px; font-size: 0.72rem; width: 100%; border-radius: 12px; margin: 0; background: var(--primary-color); color: var(--bg-dark); font-weight: bold; pointer-events: none;"><i class="fa-solid fa-file-pdf"></i> Vedi PDF</button>`;
        }
        
        const isInternationalClass = author.isInternational ? 'card-international' : '';

        const card = `
            <div class="author-card glass ${isInternationalClass}" style="cursor:pointer; display:flex; flex-direction:column; align-items:center; justify-content:space-between; padding: 12px !important; min-height: 200px; text-align: center;" ${onclickAttr}>
                <div class="author-image-wrapper" style="margin-bottom: 8px; width: 80px; height: 80px; aspect-ratio: 1; border-radius: 50%; overflow: hidden; border: 2px solid var(--primary-color); background: #fff; flex-shrink: 0;">
                    <img src="${author.image}" alt="${author.name}" style="width:100%; height:100%; object-fit:cover;">
                </div>
                <div style="flex-grow:1; display:flex; flex-direction:column; justify-content:center; width:100%; margin-bottom: 8px;">
                    <div style="font-family: var(--font-heading); font-weight:bold; font-size:0.95rem; color:#f5c53c; line-height:1.2; text-shadow:0 1px 3px rgba(0,0,0,0.3);">${author.name}</div>
                </div>
                <div style="width:100%;">
                    ${content}
                </div>
            </div>
        `;
        // Conserva l'ordine cronologico (dal primo autore studiato all'ultimo)
        grid.insertAdjacentHTML('beforeend', card); 
    });

    // Search filter
    const searchInput = document.getElementById('search-scheda-input') || document.querySelector('#view-schede input.input-control');
    if (searchInput) {
        searchInput.oninput = function() {
            const q = searchInput.value.toLowerCase().trim();
            grid.querySelectorAll('.author-card').forEach(card => {
                const nameDiv = card.querySelector('div[style*="font-family"]') || card;
                const name = nameDiv ? nameDiv.textContent.toLowerCase() : '';
                card.style.display = name.includes(q) ? '' : 'none';
            });
        };
    }
}

/* =========================================
   MULTIPLE TEAMS (STORAGE) & AUTHENTICATION
========================================= */

let currentUserEmail = null;
let currentUserRole = null;

window.selfHealMissionsCount = async function() {
    try {
        if (!currentUserEmail) return;
        
        // 1. Recupera tutte le missioni approvate
        const missionsSnap = await window.db.collection('fanta_missions').where("status", "==", "approved").get();
        const approvedMissions = missionsSnap.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        
        // 2. Recupera i team in base al ruolo dell'utente
        let teams = [];
        if (currentUserEmail === "prof.memmo@gmail.com") {
            // Admin vede tutto e corregge tutto
            teams = await fanta_db.getTeams();
        } else {
            // Docente/studente vede e corregge solo le proprie squadre
            teams = await fanta_db.getUserTeams(currentUserEmail);
            // Più quelle in collaborazione
            const collTeams = await fanta_db.getCollaboratedTeams(currentUserEmail);
            teams = [...teams, ...collTeams];
            // Rimuovi eventuali duplicati
            const ids = new Set();
            teams = teams.filter(t => {
                if (ids.has(t.id)) return false;
                ids.add(t.id);
                return true;
            });
        }
        
        // 3. Verifica per ciascuna squadra se il conteggio coincide con le missioni approvate realmente presenti
        let hasChanges = false;
        for (const team of teams) {
            const actualCount = approvedMissions.filter(m => m.teamId === team.id).length;
            const expectedCount = parseInt(team.missionsCompleted || 0, 10);
            
            if (actualCount !== expectedCount) {
                console.log(`Self-Healing: Correzione missionsCompleted per il team ${team.name} (ID: ${team.id}) da ${expectedCount} a ${actualCount}`);
                const ref = await window.fanta_db.getTeamDocRef(team.id);
                await ref.update({ missionsCompleted: actualCount });
                hasChanges = true;
            }
        }
        
        // Se ci sono stati aggiornamenti, ricarica la visualizzazione profilo o classifiche
        if (hasChanges) {
            if (typeof window.renderProfilo === 'function') window.renderProfilo();
            if (typeof window.renderAdminSquadre === 'function') window.renderAdminSquadre();
            if (typeof window.renderAdminMissioni === 'function') await window.renderAdminMissioni();
        }
    } catch (e) {
        console.error("Errore durante il self-healing dei conteggi missioni:", e);
    }
};

function checkLoginSession() {
    // Risolvi esplicitamente il redirect se presente, per assicurarci che
    // Firebase processi l'accesso appena la pagina si ricarica dopo Google
    if (window.auth && typeof window.auth.getRedirectResult === 'function') {
        window.auth.getRedirectResult().catch(error => {
            console.error("Errore getRedirectResult:", error);
        });
    }

    // Ripristina modalità se salvata
    const savedMode = localStorage.getItem('fanta_active_mode');
    if (savedMode) {
        currentTeamMode = savedMode;
        currentLeaderboardMode = savedMode;
    }

    fanta_db.onAuthStateChanged(async (user) => {
        if (!user) {
            // Verifica sessione SSO da localStorage (per studenti registrati dall'Hub o token persistito)
            const ssoRole = localStorage.getItem('hub_user_role') || localStorage.getItem('fanta_user_role');
            const ssoClass = localStorage.getItem('hub_user_class') || localStorage.getItem('pm_student_class') || localStorage.getItem('fanta_active_team_code');
            const ssoEmail = localStorage.getItem('hub_user_email') || localStorage.getItem('fanta_user_email');
            
            if (ssoRole === 'studente' && ssoClass) {
                currentUserRole = 'studente';
                currentUserEmail = ssoEmail || '';
                localStorage.setItem('fanta_active_team_code', ssoClass);
                localStorage.setItem('pm_student_class', ssoClass);
                setLoggedIn(ssoEmail || 'studente', 'studente');
                if (typeof window.navigateTo === 'function') {
                    window.navigateTo('view-welcome', false);
                }
                return;
            }

            if (ssoRole === 'viandante' || ssoRole === 'fantamico') {
                currentUserRole = 'fantamico';
                currentUserEmail = ssoEmail || 'viandante';
                setLoggedIn(currentUserEmail, 'fantamico');
                if (typeof window.navigateTo === 'function') {
                    window.navigateTo('view-welcome', false);
                }
                return;
            }

            if ((ssoRole === 'docente' || ssoRole === 'teacher' || ssoRole === 'admin') && (ssoEmail || localStorage.getItem('hub_user_name'))) {
                currentUserRole = ssoRole === 'admin' ? 'admin' : 'docente';
                currentUserEmail = ssoEmail || 'docente@scuola.it';
                setLoggedIn(currentUserEmail, currentUserRole);
                if (typeof window.navigateTo === 'function') {
                    window.navigateTo('view-welcome', false);
                }
                return;
            }

            // Mostra stato Ospite nell'header
            const loginHubBtn = document.getElementById('btn-login-hub-dropdown');
            const profileBtn = document.getElementById('btn-profile-dropdown');
            const inviteBtn = document.getElementById('btn-invite-dropdown');
            const bottomRow = document.getElementById('dropdown-bottom-row');
            if (loginHubBtn) loginHubBtn.style.display = 'flex';
            if (profileBtn) profileBtn.style.display = 'none';
            if (inviteBtn) inviteBtn.style.display = 'none';
            if (bottomRow) bottomRow.style.display = 'none';

            // Mostra la home di benvenuto
            if(typeof window.navigateTo === 'function') {
                window.navigateTo('view-welcome');
            } else {
                document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
                document.getElementById('view-welcome').classList.add('active');
                document.getElementById('view-welcome').style.display = '';
            }
            return;
        }

        if (user) {
            const email = user.email.toLowerCase();
            currentUserEmail = email;
            
            // 1. Verifica sull'Hub Centrale (Single Sign-On Auth)
            let isSuperAdmin = (email === "prof.memmo@gmail.com");
            const isStudentVirtual = (user.uid && user.uid.startsWith('stud_')) || (email && email.includes('@studente.profmemmo.it'));
            let hubRole = isSuperAdmin ? 'admin' : (isStudentVirtual ? 'studente' : 'docente');
            let hubStudentClass = '';
            let hubStudentTeamId = '';

            if (isStudentVirtual) {
                try {
                    const tokRes = await user.getIdTokenResult();
                    if (tokRes && tokRes.claims) {
                        if (tokRes.claims.classId) hubStudentClass = tokRes.claims.classId;
                    }
                } catch(eTok) {}
            }
            
            try {
                const hubDoc = await window.db.collection('hub_users').doc(user.uid).get();
                if (hubDoc.exists) {
                    const hubData = hubDoc.data();
                    if (!isSuperAdmin && hubData.statusAccount && (hubData.statusAccount === 'rejected' || hubData.statusAccount === 'suspended')) {
                        alert("Accesso negato: L'account è stato sospeso nell'Hub.");
                        window.location.href = 'https://prof-memmo.github.io/prof-memmo-gestione-siti/portal.html';
                        return;
                    }
                    if (hubData.role === 'admin' || isSuperAdmin) {
                        hubRole = 'admin';
                    } else if (hubData.role === 'docente') {
                        hubRole = 'docente';
                    } else if (hubData.role === 'viandante' || hubData.role === 'forestiero' || hubData.role === 'fantamico') {
                        hubRole = 'fantamico';
                    } else {
                        hubRole = 'studente';
                    }
                    hubStudentClass = hubData.classCode || hubData.className || hubData.classe || hubStudentClass;
                    hubStudentTeamId = hubData.teamId || '';
                }
            } catch (err) {
                console.warn("Verifica Hub (fallback):", err);
            }

            // 2. Protezione pannello admin locale
            if (window.location.pathname.includes('admin.html')) {
                if (!isSuperAdmin) {
                    alert("Accesso negato. Solo l'amministratore può accedere al pannello di controllo.");
                    window.location.href = 'index.html';
                    return;
                }
            }

            // 3. Sincronizzazione profilo FantaLetteratura
            currentUserRole = isSuperAdmin ? 'admin' : hubRole;
            setLoggedIn(email, currentUserRole);

            try {
                await window.db.collection('fanta_users').doc(email).set({
                    email: email,
                    role: currentUserRole,
                    name: user.displayName || email.split('@')[0],
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
            } catch (saveErr) {
                console.warn("Aggiornamento fanta_users:", saveErr);
            }

            // Visualizzazione admin se admin
            if (isSuperAdmin && window.location.pathname.includes('admin.html')) {
                const _c = document.getElementById('app-container');
                if (_c) _c.style.display = 'block';
                if (typeof window.renderAdminAutori === 'function') window.renderAdminAutori();
                if (typeof renderNotifiche === 'function') renderNotifiche();
            }

            const adminMenuItem = document.getElementById('menu-admin-item');
            if (adminMenuItem) {
                adminMenuItem.style.display = (isSuperAdmin || currentUserRole === 'admin') ? 'block' : 'none';
            }

            if (!window.location.pathname.includes('admin.html')) {
                if (pendingInitialView) {
                    const target = pendingInitialView;
                    pendingInitialView = null;
                    navigateTo(target, false);
                } else {
                    if (currentUserRole === 'studente') {
                        const effectiveClass = hubStudentClass || localStorage.getItem('hub_user_class') || localStorage.getItem('pm_student_class') || localStorage.getItem('fanta_active_team_code') || '';
                        if (effectiveClass) {
                            localStorage.setItem('fanta_active_team_code', effectiveClass);
                            localStorage.setItem('pm_student_class', effectiveClass);
                        }
                        if (hubStudentTeamId) {
                            localStorage.setItem('fanta_active_team_id', hubStudentTeamId);
                        }
                        // Lo studente autenticato accede direttamente alla Home per consultare la sua squadra e i punteggi
                        navigateTo('view-welcome', false);
                    } else if (currentUserRole === 'docente' || currentUserRole === 'fantamico' || isSuperAdmin) {
                        navigateTo('view-welcome', false);
                    } else {
                        navigateTo('view-welcome', false);
                    }
                }
            }

            if (typeof window.selfHealMissionsCount === 'function') {
                window.selfHealMissionsCount();
            }
        } else {
            setLoggedOut();
            if (window.location.pathname.includes('admin.html')) {
                alert("Devi effettuare l'accesso per visualizzare il pannello admin.");
                window.location.href = 'https://prof-memmo.github.io/prof-memmo-gestione-siti/portal.html?redirect=fantaletteratura';
            } else {
                navigateTo('view-welcome', false);
            }
        }
    });
}

window.selectOnboardingRole = async function(role) {
    const user = window.auth ? window.auth.currentUser : null;
    if (!user) {
        navigateTo('view-welcome');
        return;
    }
    const email = user.email.toLowerCase();
    currentUserRole = role;
    setLoggedIn(email, role);

    try {
        await window.db.collection('fanta_users').doc(email).set({
            email: email,
            role: role,
            name: user.displayName || email.split('@')[0],
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
    } catch (e) {
        console.warn("Salvataggio ruolo fanta_users:", e);
    }

    if (role === 'studente') {
        const studentClass = localStorage.getItem('hub_user_class') || localStorage.getItem('pm_student_class') || '';
        if (studentClass) {
            localStorage.setItem('fanta_active_team_code', studentClass);
        }
        navigateTo('view-welcome');
    } else {
        navigateTo('view-welcome');
    }
};

async function loginGoogle() {
    const checkAge = document.getElementById('welcome-check-age')?.checked;
    const checkPrivacy = document.getElementById('welcome-check-privacy')?.checked;
    if (!checkAge || !checkPrivacy) {
        alert("Devi confermare l'età e accettare Privacy Policy e Termini per continuare.");
        return;
    }

    try {
        const result = await fanta_db.loginWithGoogle();
        const user = result.user;
        const email = user.email.toLowerCase();

        // checkLoginSession gestirà la logica di approvazione/reindirizzamento
    } catch (error) {
        console.error("Google Login Error:", error);
        if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
            // Ignoriamo l'errore: su Safari iOS spesso il popup si "stacca" ma il login prosegue in background.
            // onAuthStateChanged rileverà l'accesso completato tra poco.
            console.log("Popup interrotto. Attendiamo il completamento in background...");
        } else {
            alert("Attendi qualche istante o ricarica la pagina. Se sei su Instagram, apri il sito in Safari/Chrome.");
        }
    }
}

async function checkStudentConsent() {
    const codeInput = document.getElementById('student-code-input').value.trim().toUpperCase();
    const ageCheck = document.getElementById('student-check-age').checked;
    const privacyCheck = document.getElementById('student-check-privacy').checked;

    if (!codeInput) {
        alert("Inserisci il codice della tua classe per continuare.");
        return;
    }

    if (!hasReadPrivacy || !hasReadTermini) {
        hasReadPrivacy = true;
        hasReadTermini = true;
        window.hasReadPrivacy = true;
        window.hasReadTermini = true;
    }

    if (!ageCheck || !privacyCheck) {
        alert("Devi dichiarare l'età e accettare la Privacy Policy per procedere.");
        return;
    }

    try {
        const team = await fanta_db.getTeamByCode(codeInput);
        if (!team) {
            alert("Codice non valido. Verifica il codice classe con il tuo docente.");
            return;
        }

        // Verifica Piano Abbonamento del Docente proprietario tramite HubSubscriptionGuard
        if (window.HubSubscriptionGuard && typeof window.HubSubscriptionGuard.validateStudentAccess === 'function') {
            const guardCheck = await window.HubSubscriptionGuard.validateStudentAccess(team.classCode || codeInput);
            if (!guardCheck.allowed) {
                alert(guardCheck.reason || "La classe associata a questo codice appartiene a un docente il cui piano attuale non include questo gioco. Contatta il tuo insegnante.");
                return;
            }
        }

        // Verifica capienza massima di 5 studenti per squadra (solo se associato a una squadra specifica)
        const user = window.auth ? window.auth.currentUser : null;
        const userEmail = user ? user.email.toLowerCase() : '';
        if (!team.isClassOnly) {
            const currentMembers = await fanta_db.getStudentsInTeam(team.id);
            const teamMembersArray = Array.isArray(team.members) ? team.members : [];
            const isAlreadyMember = currentMembers.some(m => (m.email || '').toLowerCase() === userEmail || (m.id || '').toLowerCase() === userEmail) ||
                teamMembersArray.some(m => {
                    if (typeof m === 'string') return m.toLowerCase() === userEmail;
                    return (m.email || '').toLowerCase() === userEmail || (m.studentId || m.uid || m.id || '').toLowerCase() === userEmail;
                });

            if (!isAlreadyMember && currentMembers.length >= 5 && teamMembersArray.length >= 5) {
                alert(`Questa squadra ha già raggiunto il limite massimo di 5 componenti (${currentMembers.length}/5). Contatta il tuo docente.`);
                return;
            }
        }

        // Verifica capienza complessiva della classe (Formula Flessibile: max 30 studenti per Piano Base)
        if (!team.isClassOnly && team.ownerEmail) {
            try {
                const ownerEmailClean = team.ownerEmail.toLowerCase().trim();
                const ownerTeams = await fanta_db.getUserTeams(ownerEmailClean);
                let totalStudentsInClass = 0;
                for (const t of ownerTeams) {
                    const mems = await fanta_db.getStudentsInTeam(t.id);
                    totalStudentsInClass += (mems ? mems.length : 0);
                }
                if (totalStudentsInClass >= 30) {
                    alert("Questa classe ha raggiunto la capienza massima consentita per il Piano Base (30 studenti). Per classi più numerose, il docente può passare al Piano Docente nell'Hub.");
                    return;
                }
            } catch (capErr) {
                console.warn("Verifica capienza classe non bloccante:", capErr);
            }
        }

        // Salviamo il ruolo per i futuri login, se l'utente è autenticato tramite Google
        if (user) {
            try {
                await window.db.collection('fanta_users').doc(user.email.toLowerCase()).set({
                    email: user.email.toLowerCase(),
                    role: 'studente',
                    teamId: team.id,
                    teamCode: codeInput,
                    classCode: team.classCode || codeInput,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
            } catch (roleErr) {
                console.error("Errore salvataggio ruolo studente:", roleErr);
            }
        }

        // Salviamo il codice e lo stato dello studente localmente
        localStorage.setItem('fanta_active_team_code', codeInput);
        localStorage.setItem('fanta_active_team_id', team.id);
        if (team.classCode) localStorage.setItem('pm_student_class', team.classCode);
        else localStorage.setItem('pm_student_class', codeInput);
        
        currentUserRole = 'studente';
        window.currentUserRole = 'studente';
        localStorage.setItem('fanta_user_role', 'studente');
        localStorage.setItem('hub_user_role', 'studente');
        if (!currentUserEmail) {
            currentUserEmail = 'studente@classe.local';
            window.currentUserEmail = currentUserEmail;
        }
        
        // Imposta automaticamente il campionato della squadra
        if (team.mode) {
            localStorage.setItem('fanta_active_mode', team.mode);
            currentTeamMode = team.mode;
            currentLeaderboardMode = team.mode;
            // Se eravamo in un'altra vista, forziamo il refresh dei dati prima di navigare
            if (typeof populateAuthorSelects === 'function') populateAuthorSelects(team.mode);
            if (typeof populateSchede === 'function') populateSchede(team.mode);
        }

        const now = new Date();
        const timestamp = now.toLocaleDateString('it-IT') + ' ' + now.toLocaleTimeString('it-IT');
        localStorage.setItem('fanta_student_consent', timestamp);

        const displayName = team.name || `Classe ${codeInput}`;
        alert(`Benvenuto! Accesso effettuato per: ${displayName}`);
        navigateTo('view-classifiche');
    } catch (e) {
        console.error("Errore validazione codice:", e);
        alert("Si è verificato un errore durante la verifica del codice. Riprova tra poco.");
    }
}

function inviaMessaggioContatto(event) {
    if(event) event.preventDefault();
    const privacyCheck = document.getElementById('contact-check-privacy').checked;
    const messaggio = document.getElementById('contatti-messaggio').value.trim();

    if (!messaggio) {
        alert("Inserisci un messaggio.");
        return;
    }

    if (!hasReadPrivacy) {
        alert("Per proseguire è necessario aprire e leggere la Privacy Policy cliccando sul relativo link.");
        return;
    }

    if (!privacyCheck) {
        alert("Devi accettare la Privacy Policy per inviare il messaggio.");
        return;
    }

    alert("Messaggio inviato con successo! Ti risponderemo al più presto.");
    // Logica di invio mail simulata o reale verrebbe qui
    navigateTo('view-welcome');
}

function eliminaAccountTotale() {
    if (confirm("ATTENZIONE: Se procedi, verranno rimossi DEFINITIVAMENTE tutti i tuoi dati locali e verrai disconnesso. Vuoi continuare?")) {
        fanta_db.logout().finally(() => {
            localStorage.clear();
            alert("Dati locali rimossi. Verrai reindirizzato alla Home.");
            window.location.reload();
        });
    }
}

function azzeraTutteSpunte() {
    const mode = window.currentAdminMode || 'terze';
    const modeCfg = GAME_MODES[mode] || GAME_MODES.terze;
    
    if(!confirm(`Vuoi davvero azzerare tutte le spunte della modalità ${modeCfg.label} e ricominciare il gioco?`)) return;
    
    const pool = modeCfg.authors || AUTHORS;
    pool.forEach(a => {
        a.isPointsRevealed = false;
        a.isSchedaRevealed = false;
    });
    
    saveGameState(mode);
    if (typeof window.renderAdminAutori === 'function') window.renderAdminAutori(mode);
    alert(`Tutte le spunte della modalità ${modeCfg.label} sono state rimosse!`);
}


async function logoutDocente() {
    await fanta_db.logout();
    currentUserEmail = null;
    window.currentUserEmail = null;
    
    // Header Unificato: Reimposta a stato Ospite
    const headerUserName = document.getElementById('header-user-name');
    const headerUserRole = document.getElementById('header-user-role');
    const dropdownTitle = document.getElementById('dropdown-user-title');
    const dropdownSubtitle = document.getElementById('dropdown-user-subtitle');
    const headerAvatar = document.getElementById('header-user-avatar-img');
    const loginHubBtn = document.getElementById('btn-login-hub-dropdown');
    const profileBtn = document.getElementById('btn-profile-dropdown');
    const inviteBtn = document.getElementById('btn-invite-dropdown');
    const bottomRow = document.getElementById('dropdown-bottom-row');
    const notifBadge = document.getElementById('header-notification-badge');

    if (headerUserName) headerUserName.textContent = 'ACCEDI';
    if (headerUserRole) headerUserRole.textContent = 'OSPITE';
    if (dropdownTitle) dropdownTitle.textContent = 'OSPITE';
    if (dropdownSubtitle) dropdownSubtitle.textContent = 'NON AUTENTICATO';
    if (headerAvatar) headerAvatar.src = 'https://prof-memmo.github.io/prof-memmo-gestione-siti/shared/assets/branding/prof-memmo/prof-memmo-avatar.png';
    if (loginHubBtn) loginHubBtn.style.display = 'flex';
    if (profileBtn) profileBtn.style.display = 'none';
    if (inviteBtn) inviteBtn.style.display = 'none';
    if (bottomRow) bottomRow.style.display = 'none';
    if (notifBadge) notifBadge.style.display = 'none';

    if (typeof window.closeUserDropdown === 'function') window.closeUserDropdown();

    const loginSec = document.getElementById('login-section');
    const loggedSec = document.getElementById('logged-in-section');
    if(loginSec) loginSec.style.display = 'block';
    if(loggedSec) loggedSec.style.display = 'none';
    
    // Hide Profile & Squadra tabs/links
    const pLink = document.getElementById('menu-link-profilo');
    const pTab = document.getElementById('tab-item-profilo');
    const sTab = document.getElementById('tab-item-squadra');
    if(pLink) pLink.classList.add('hidden');
    if(pTab) pTab.classList.add('hidden');
    if(sTab) sTab.classList.add('hidden');
    
    const profEmail = document.getElementById('profilo-email');
    const profAdminEmail = document.getElementById('admin-profilo-email');
    const profSqList = document.getElementById('profilo-squadre-list');
    const profMisList = document.getElementById('profilo-missioni-list');
    
    if(profEmail) profEmail.value = "";
    if(profSqList) profSqList.innerHTML = '<i>Nessuna squadra caricata. Entra nella home e iscrivi una classe.</i>';
    if(profMisList) profMisList.innerHTML = '<i>Ancora nessuna missione...</i>';
    
    navigateTo('view-welcome');
}

/* =========================================
   LEGAL MODALS
========================================= */

let hasReadPrivacy = false;
let hasReadTermini = false;


// Chiudi modali cliccando fuori dal contenuto
window.onclick = function(event) {
    if (event.target.classList.contains('modal-legal')) {
        event.target.style.display = 'none';
        document.body.style.overflow = 'auto';
    }
    if (event.target.id === 'share-modal') event.target.style.display = 'none';
}

function setLoggedIn(email, role = '') {
    currentUserEmail = email;
    window.currentUserEmail = email;
    if (role) {
        localStorage.setItem('fanta_user_role', role);
        localStorage.setItem('hub_user_role', role);
        currentUserRole = role;
    } else {
        currentUserRole = localStorage.getItem('fanta_user_role') || '';
    }
    window.currentUserRole = currentUserRole;

    // Aggiorna e memorizza il nome utente in localStorage per sincronizzazione anti-flicker Safari
    const authUser = (window.auth && window.auth.currentUser) || (window.firebase && firebase.auth && firebase.auth().currentUser);
    const displayName = (window.currentUserData && window.currentUserData.name) || (authUser && authUser.displayName) || (email === 'prof.memmo@gmail.com' ? 'Prof. Memmo' : (email ? email.split('@')[0] : 'Docente'));
    if (displayName) {
        localStorage.setItem('fanta_user_name', displayName);
        localStorage.setItem('hub_user_name', displayName);
        const headerNameEl = document.getElementById('header-user-name');
        const dropdownTitleEl = document.getElementById('dropdown-user-title');
        if (headerNameEl) headerNameEl.textContent = displayName.toUpperCase();
        if (dropdownTitleEl) dropdownTitleEl.textContent = displayName.toUpperCase();
    }
    
    const isTeacher = currentUserRole === 'admin' || currentUserRole === 'docente' || currentUserRole === 'teacher' || email === 'prof.memmo@gmail.com';
    const isFantamico = currentUserRole === 'fantamico' || currentUserRole === 'viandante' || currentUserRole === 'guest';
    const isStudent = currentUserRole === 'studente';

    // Header Unificato: Mostra voci utente autenticato nel dropdown
    const loginHubBtn = document.getElementById('btn-login-hub-dropdown');
    const profileBtn = document.getElementById('btn-profile-dropdown');
    const inviteBtn = document.getElementById('btn-invite-dropdown');
    const bottomRow = document.getElementById('dropdown-bottom-row');

    if (loginHubBtn) loginHubBtn.style.display = 'none';
    if (profileBtn) profileBtn.style.display = 'flex';
    if (inviteBtn) inviteBtn.style.display = isTeacher ? 'flex' : 'none';
    if (bottomRow) bottomRow.style.display = 'flex';

    const loginSec = document.getElementById('login-section');
    const loggedSec = document.getElementById('logged-in-section');
    if(loginSec) loginSec.style.display = 'none';
    if(loggedSec) loggedSec.style.display = 'block';
    
    const loggedWelc = document.getElementById('logged-in-welcome');
    const loggedInNormalContent = document.getElementById('logged-in-normal-content');
    
    // Aggiorna etichette di ruolo
    const headerRoleEl = document.getElementById('header-user-role');
    const dropdownRoleEl = document.getElementById('dropdown-user-subtitle');
    let roleText = 'DOCENTE REGISTRATO';
    if (currentUserRole === 'admin' || email === 'prof.memmo@gmail.com') roleText = 'AMMINISTRATORE';
    else if (isTeacher) roleText = 'DOCENTE REGISTRATO';
    else if (isFantamico) roleText = 'FANTAMICO';
    else if (isStudent) roleText = 'STUDENTE';
    if (headerRoleEl) headerRoleEl.textContent = roleText;
    if (dropdownRoleEl) dropdownRoleEl.textContent = roleText;

    if (loggedWelc) {
        if (currentUserRole === 'admin' || email === 'prof.memmo@gmail.com') loggedWelc.textContent = "Bentornato, Amministratore!";
        else if (isTeacher) loggedWelc.textContent = "Bentornato, Prof!";
        else if (isFantamico) loggedWelc.textContent = "Ciao, Viandante!";
        else if (isStudent) loggedWelc.textContent = "Ciao, Studente!";
        else loggedWelc.textContent = "Benvenuto!";
    }
    
    if (typeof renderProfilo === 'function') renderProfilo();
    if (typeof renderNotifiche === 'function') renderNotifiche();
    if (loggedInNormalContent) {
        if (isStudent) {
            loggedInNormalContent.innerHTML = `
                <div style="text-align:center; padding:15px; color:var(--text-muted);">
                    <i class="fa-solid fa-spinner fa-spin" style="font-size:1.5rem; margin-bottom:8px; display:block;"></i>
                    Caricamento della tua squadra...
                </div>
            `;
            
            (async () => {
                try {
                    let hubUserObj = {};
                    try { hubUserObj = JSON.parse(localStorage.getItem('hub_user') || '{}'); } catch(e){}
                    const user = window.auth ? window.auth.currentUser : null;
                    const uid = (user ? user.uid : '') || hubUserObj.uid || localStorage.getItem('hub_user_uid') || '';
                    const studentName = hubUserObj.displayName || hubUserObj.name || localStorage.getItem('hub_user_name') || '';
                    let assignedTeam = null;

                    if (uid || studentName) {
                        const snap = await window.db.collection('fanta_teams').get();
                        snap.forEach(d => {
                            const data = d.data();
                            if (data.status === 'archived' || data.archivedYear) return;
                            if (Array.isArray(data.members)) {
                                if (data.members.some(m => {
                                    if (typeof m === 'object' && m !== null) {
                                        return (uid && (m.uid === uid || m.id === uid)) ||
                                               (studentName && m.name && m.name.toLowerCase() === studentName.toLowerCase());
                                    }
                                    return (uid && m === uid) || (studentName && String(m).toLowerCase() === studentName.toLowerCase());
                                })) {
                                    assignedTeam = { docId: d.id, id: data.id || d.id, ...data };
                                }
                            }
                        });
                    }

                    if (assignedTeam) {
                        window.currentUserTeamId = assignedTeam.docId || assignedTeam.id;
                        const authors = Array.isArray(assignedTeam.authors) ? assignedTeam.authors : [];
                        const isDraftComplete = assignedTeam.draftCompleted || authors.length === 5;

                        loggedInNormalContent.innerHTML = `
                            <div class="glass" style="padding:20px; border-radius:14px; border:1px solid rgba(212,175,55,0.3); background:rgba(0,0,0,0.4); margin-bottom:15px; text-align:left;">
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                                    <span style="font-size:0.75rem; background:rgba(212,175,55,0.15); color:var(--accent-gold); padding:3px 10px; border-radius:12px; font-weight:700;">
                                        🏆 LA TUA SQUADRA
                                    </span>
                                    <span style="font-size:0.8rem; color:var(--text-muted);">
                                        Classe: <b style="color:#fff;">${assignedTeam.classe || assignedTeam.className || '-'}</b>
                                    </span>
                                </div>
                                <h3 style="margin:0 0 10px 0; color:#fff; font-family:var(--font-heading); font-size:1.3rem;">
                                    ${assignedTeam.name || 'Squadra'}
                                </h3>
                                
                                ${!isDraftComplete ? `
                                    <div style="background:rgba(234,179,8,0.1); border:1px solid rgba(234,179,8,0.25); border-radius:10px; padding:12px; margin-bottom:15px;">
                                        <div style="font-size:0.85rem; color:#fef08a; font-weight:700; margin-bottom:4px;">
                                            <i class="fa-solid fa-wand-magic-sparkles"></i> Scegli i 5 Autori della tua Squadra
                                        </div>
                                        <p style="font-size:0.8rem; color:#e2e8f0; margin:0 0 10px 0; line-height:1.4;">
                                            Il tuo docente ti ha inserito in questa squadra! Scegli adesso i tuoi 5 autori letterari con il budget di 20.000 lire.
                                        </p>
                                        <button class="btn" onclick="window.avviaDraftSquadra('${assignedTeam.docId || assignedTeam.id}')" style="width:100%; padding:10px; font-size:0.9rem; font-weight:800; background:linear-gradient(135deg, var(--accent-gold), #b89628); color:#1a1614; border:none; border-radius:8px; cursor:pointer;">
                                            ⭐ Scegli i 5 Autori
                                        </button>
                                    </div>
                                ` : `
                                    <div style="background:rgba(34,197,94,0.1); border:1px solid rgba(34,197,94,0.25); border-radius:10px; padding:12px; margin-bottom:15px;">
                                        <div style="font-size:0.82rem; color:#86efac; font-weight:700; margin-bottom:6px; display:flex; justify-content:space-between;">
                                            <span>⭐ 5 AUTORI SCHIERATI</span>
                                            <span>${assignedTeam.points || 0} pt</span>
                                        </div>
                                        <div style="display:flex; flex-wrap:wrap; gap:6px;">
                                            ${authors.map(a => `<span style="font-size:0.75rem; background:rgba(0,0,0,0.4); color:var(--accent-gold); padding:3px 8px; border-radius:6px; border:1px solid rgba(255,255,255,0.1);">${a.name || a}</span>`).join('')}
                                        </div>
                                    </div>
                                `}

                                <div style="display:flex; flex-direction:column; gap:8px;">
                                    <button class="btn btn-secondary" style="width:100%; font-size:0.85rem;" onclick="navigateTo('view-classifiche')">
                                        <i class="fa-solid fa-ranking-star"></i> Vedi le Classifiche
                                    </button>
                                    <button class="btn btn-secondary" style="width:100%; font-size:0.85rem;" onclick="navigateTo('view-schede')">
                                        <i class="fa-solid fa-book-open"></i> Esplora Schede Autore
                                    </button>
                                </div>
                            </div>
                        `;
                    } else {
                        const teamCode = localStorage.getItem('fanta_active_team_code') || localStorage.getItem('hub_user_class') || localStorage.getItem('pm_student_class') || '';
                        loggedInNormalContent.innerHTML = `
                            <h3 class="text-center mb-1 text-primary">Area Studente</h3>
                            <p class="text-center" style="font-size: 0.9rem; margin-bottom:20px;">
                                Benvenuto nel Campionato FantaLetteratura!
                                ${teamCode ? `<br>Classe attiva: <b style="color:var(--accent-gold);">${teamCode}</b><br><span style="font-size:0.82rem; color:var(--text-muted); display:inline-block; margin-top:4px;">Il tuo docente ti assegnerà alla tua squadra per comporre i 5 Autori.</span>` : `<br><span style="color:#fbbf24;">Inserisci il codice classe fornito dal tuo docente per iniziare.</span>`}
                            </p>
                            <div style="display:flex; flex-direction:column; gap:10px;">
                                ${!teamCode ? `<button class="btn" style="width:100%; background:var(--primary-color);" onclick="navigateTo('view-studenti')"><i class="fa-solid fa-key"></i> Inserisci Codice Classe</button>` : ''}
                                <button class="btn" style="width:100%;" onclick="navigateTo('view-classifiche')"><i class="fa-solid fa-ranking-star"></i> Vedi le Classifiche</button>
                                <button class="btn btn-secondary" style="width:100%; border-width:2px;" onclick="navigateTo('view-schede')"><i class="fa-solid fa-book-open"></i> Esplora le Schede Autore</button>
                            </div>
                        `;
                    }
                } catch (e) {
                    console.error("Errore fetch squadra studente:", e);
                }
            })();
        } else if (isFantamico) {
            loggedInNormalContent.innerHTML = `
                <h3 class="text-center mb-1 text-primary">Bentornato, Viandante!</h3>
                <p class="text-center" style="font-size: 0.9rem; margin-bottom:20px;">Hai effettuato l'accesso all'area personale Viandante.</p>
                <div style="display:flex; flex-direction:column; gap:10px;">
                    <button class="btn" style="width:100%;" onclick="navigateTo('view-mia-squadra')"><i class="fa-solid fa-shield-halved"></i> Vai alla tua Squadra</button>
                </div>
            `;
        } else {
            loggedInNormalContent.innerHTML = `
                <h3 class="text-center mb-1 text-primary">Bentornato, Prof!</h3>
                <p class="text-center" style="font-size: 0.9rem; margin-bottom:20px;">Hai effettuato l'accesso all'area personale.</p>
                <div style="display:flex; flex-direction:column; gap:10px;">
                    <button class="btn" style="width:100%;" onclick="navigateTo('view-profilo')">Vai al tuo Profilo</button>
                </div>
            `;
        }
    }
    
    // Gestione visibilità Tab Dock Bar: Profilo/Pannello per Docenti/Admin, Squadra per Studenti/Viandanti
    const pTab = document.getElementById('tab-item-profilo');
    const sTab = document.getElementById('tab-item-squadra');
    if(pTab) {
        if (isStudent || isFantamico) pTab.classList.add('hidden');
        else pTab.classList.remove('hidden');
    }
    if(sTab) {
        if (isStudent || isFantamico) sTab.classList.remove('hidden');
        else sTab.classList.add('hidden');
    }

    const adminTab = document.getElementById('tab-item-admin');
    if (adminTab) {
        if (email === 'prof.memmo@gmail.com' || currentUserRole === 'admin') adminTab.classList.remove('hidden');
        else adminTab.classList.add('hidden');
    }

    const profEmail = document.getElementById('profilo-email');
    if(profEmail) profEmail.value = email;
    const profAdminEmail = document.getElementById('admin-profilo-email');
    if(profAdminEmail) profAdminEmail.value = email;
    
    const appContainer = document.getElementById('app-container');
    if(appContainer) appContainer.style.display = 'block';

    if (!isStudent) {
        renderProfilo();
    }
    
    if (typeof renderNotifiche === 'function') {
        renderNotifiche();
    }
}

function setLoggedOut() {
    currentUserEmail = null;
    currentUserRole = null;
    window.currentUserEmail = null;
    window.currentUserRole = null;
    window.currentUserTeamId = null;
    localStorage.removeItem('fanta_user_role');
    
    // Sidebar and menu-btn removed
    
    const loginSec = document.getElementById('login-section');
    const loggedSec = document.getElementById('logged-in-section');
    if(loginSec) loginSec.style.display = 'block';
    if(loggedSec) loggedSec.style.display = 'none';
    
    const pLink = document.getElementById('menu-link-profilo');
    const pTab = document.getElementById('tab-item-profilo');
    const sTab = document.getElementById('tab-item-squadra');
    if(pLink) pLink.classList.add('hidden');
    if(pTab) pTab.classList.add('hidden');
    if(sTab) sTab.classList.add('hidden');

    // Nascondi link pannello admin
    const adminMenuItem = document.getElementById('menu-admin-item');
    if (adminMenuItem) adminMenuItem.style.display = 'none';
}

window.getTeamType = function(team) {
    if (!team) return 'scuola';
    if (team.teamType === 'viandante' || team.teamType === 'scuola') {
        return team.teamType;
    }
    if (team.isViandante === true) return 'viandante';
    if (team.userRole === 'viandante' || team.userRole === 'fantamico' || team.role === 'viandante') return 'viandante';
    if (team.classe && team.classe.trim() !== '' && team.classe !== 'Nessuna' && team.classe !== 'Viandante') {
        return 'scuola';
    }
    if (team.docenteId || team.classCode || team.schoolName || team.assignedStudentUid) {
        return 'scuola';
    }
    return 'viandante';
};

async function getAllTeams(includeTest = false) {
    try {
        const dbTeams = await fanta_db.getTeams();
        return dbTeams
            .filter(t => t.status !== 'archived' && (includeTest || (!t.isTest && t.classCode !== 'TEST-MEMMO')))
            .map(t => {
                t.teamType = window.getTeamType(t);
                return t;
            });
    } catch (e) {
        console.error("Errore recupero squadre da Firebase:", e);
        return [];
    }
}

/* =========================================
   TEAM CREATION & PROFILO UTENTE
========================================= */

function setupTeamSave() {
    const saveBtn = document.getElementById('btn-save-team');
    if (!saveBtn) return;
    
    saveBtn.addEventListener('click', async () => {
        if (!currentUserEmail && window.auth && window.auth.currentUser && window.auth.currentUser.email) {
            currentUserEmail = window.auth.currentUser.email.toLowerCase();
        }

        const isStudDraft = !!window.draftingTeamId && (
            currentUserRole === 'studente' || 
            localStorage.getItem('hub_user_role') === 'studente' || 
            localStorage.getItem('fanta_user_role') === 'studente' ||
            !!localStorage.getItem('fanta_active_team_code') ||
            !!localStorage.getItem('pm_student_class')
        );
        if (!currentUserEmail && !isStudDraft) {
            alert("Devi identificarti nella Home prima di salvare una squadra!");
            navigateTo('view-welcome');
            return;
        }

        if (!currentTeamMode) {
            alert("Scegli la modalità di gioco prima di salvare la squadra!");
            return;
        }
        
        // --- Controllo Limiti Piano Base / Viandante ---
        if (window.FantaPermissions && !window.FantaPermissions.can('create_team')) {
            alert("Hai raggiunto il limite per il tuo piano.");
            return;
        }
        let planKey = 'base';
        if (window.currentUserPiano) {
            const p = window.currentUserPiano.toLowerCase();
            if (p.includes('viandante')) planKey = 'viandante';
            else if (p.includes('docente') && p.includes('ecosistema')) planKey = 'docente_ecosistema';
            else if (p.includes('docente')) planKey = 'docente_didattico';
        }
        const userRole = (typeof currentUserRole !== 'undefined' ? currentUserRole : '') || localStorage.getItem('fanta_user_role') || '';
        const isViandante = userRole === 'fantamico' || userRole === 'viandante';
        const cleanEmail = (currentUserEmail || '').toLowerCase().trim();

        if (isViandante && !window.draftingTeamId) {
            const userTeams = await fanta_db.getUserTeams(cleanEmail);
            const activeTeams = userTeams.filter(t => t.status !== 'archived');
            if (planKey === 'base') {
                if (activeTeams.length >= 1) {
                    alert("Limite Raggiunto: Il piano Base consente di creare 1 squadra a scelta nel Campionato Viandanti. Passa al Piano Viandante nell'Hub per partecipare a tutti i campionati contemporaneamente!");
                    return;
                }
            } else if (planKey === 'viandante') {
                if (activeTeams.length >= 3) {
                    alert("Hai già creato una squadra per ciascuno dei 3 campionati disponibili!");
                    return;
                }
                if (activeTeams.some(t => (t.mode || 'terze') === currentTeamMode)) {
                    alert("Hai già una squadra iscritta a questa modalità di gioco. Con il Piano Viandante puoi avere 1 squadra per ciascuna epoca letteraria!");
                    return;
                }
            }
        } else if (!isViandante && planKey === 'base' && !window.draftingTeamId) {
            const userTeams = await fanta_db.getUserTeams(cleanEmail);
            const activeTeams = userTeams.filter(t => t.status !== 'archived');
            if (activeTeams.length >= 4) {
                alert("Limite Raggiunto: Il piano Base consente massimo 4 squadre per la tua classe. Passa a un piano superiore nell'Hub per creare squadre illimitate!");
                return;
            }
        }
        // --- Fine Controllo Limiti ---

        const teamNameInput = document.querySelector('#view-squadra input[placeholder="Es: I Promessi Sposi"]').value.trim();
        const clsEl = document.getElementById('team-classe-input');
        const teamClasseInput = (clsEl ? clsEl.value.trim() : '') || (typeof currentUserClasse !== 'undefined' ? currentUserClasse : '') || (window.currentUserClass || '') || '';
        
        if(!teamNameInput) {
            alert("Inserisci il nome della squadra!");
            return;
        }

        const authorsSelected = Object.values(teamSelection).filter(a => a !== null);
        if(authorsSelected.length !== 5) {
            alert("Devi selezionare esattamente 5 autori! Al momento ne hai selezionati " + authorsSelected.length + " su 5.\n(Nota: gli autori con etichetta 'FUORI MERCATO' non possono essere acquistati per questo campionato).");
            return;
        }

        const modeKeyForValidation = window.draftingTeamMode || currentTeamMode || 'terze';
        const modeCfgForValidation = (typeof GAME_MODES !== 'undefined' && GAME_MODES[modeKeyForValidation]) || (typeof GAME_MODES !== 'undefined' && GAME_MODES.terze) || {};
        const poolForValidation = modeCfgForValidation.authors || (typeof AUTHORS !== 'undefined' ? AUTHORS : []);
        const totalBudgetForValidation = modeCfgForValidation.budget || 20000;
        let spentValidation = 0;
        authorsSelected.forEach(aid => {
            const aId = (typeof aid === 'object' && aid !== null) ? aid.id : aid;
            const a = poolForValidation.find(x => x.id === aId);
            if (a) spentValidation += (a.cost || a.points || 0);
        });
        const remainingBudgetValidation = totalBudgetForValidation - spentValidation;

        if (remainingBudgetValidation < 0) {
            alert("Budget superato di " + Math.abs(remainingBudgetValidation).toLocaleString() + " " + (modeCfgForValidation.currencyLabel || 'lire') + "! Sostituisci uno o più autori per rientrare nel budget di " + totalBudgetForValidation.toLocaleString() + " " + (modeCfgForValidation.currencyLabel || 'lire') + ".");
            return;
        }

        // Se stiamo salvando il Draft di una Squadra Assegnata (Studente o LIM Docente)
        if (window.draftingTeamId) {
            const teamDocRef = window.db.collection('fanta_teams').doc(window.draftingTeamId);
            const enforcedMode = window.draftingTeamMode || currentTeamMode || 'terze';
            const remainingBudget = remainingBudgetValidation;

            teamDocRef.update({
                authors: authorsSelected,
                budgetRemaining: remainingBudget,
                draftCompleted: true,
                mode: enforcedMode
            }).then(() => {
                if (typeof clearDraftSelectionFromLocalStorage === 'function') {
                    clearDraftSelectionFromLocalStorage();
                }
                alert("Complimenti! I 5 autori della squadra sono stati salvati con successo!");
                if (typeof window.resetTeamCreationForm === 'function') {
                    window.resetTeamCreationForm();
                } else {
                    window.draftingTeamId = null;
                    window.draftingTeamMode = null;
                    const nameInp = document.querySelector('#view-squadra input[placeholder="Es: I Promessi Sposi"]');
                    const clsInp = document.getElementById('team-classe-input');
                    if (nameInp) { nameInp.value = ""; nameInp.readOnly = false; }
                    if (clsInp) { clsInp.value = ""; clsInp.readOnly = false; }
                    if (typeof clearDraftSelectionFromLocalStorage === 'function') {
        clearDraftSelectionFromLocalStorage();
    }
    currentTeamMode = null;
                    teamSelection = { 1: null, 2: null, 3: null, 4: null, 5: null };
                    calculateBudget();
                }

                const isStud = currentUserRole === 'studente' || localStorage.getItem('hub_user_role') === 'studente' || localStorage.getItem('fanta_user_role') === 'studente' || !!localStorage.getItem('fanta_active_team_code');
                const isFant = currentUserRole === 'fantamico' || currentUserRole === 'viandante';
                if (isStud || isFant) {
                    if (typeof setLoggedIn === 'function') setLoggedIn(currentUserEmail || 'studente@classe.local', isStud ? 'studente' : currentUserRole);
                    navigateTo('view-mia-squadra');
                } else {
                    renderProfilo();
                    if (window.loadDocenteClassiComposizione) window.loadDocenteClassiComposizione();
                    navigateTo('view-profilo');
                }
            }).catch(err => {
                console.error("Errore salvataggio draft squadra:", err);
                alert("Errore durante il salvataggio del draft: " + (err.message || "Verifica la connessione e riprova."));
            });
            return;
        }

        const isViandanteUser = currentUserRole === 'viandante' || currentUserRole === 'fantamico' || currentUserRole === 'guest' || !teamClasseInput || teamClasseInput.trim() === '';
        const newTeam = {
            id: 't' + Date.now(),
            name: teamNameInput,
            classe: isViandanteUser ? '' : teamClasseInput,
            ownerEmail: currentUserEmail,
            authors: authorsSelected,
            missionsCompleted: 0,
            minigamePoints: 0,
            mode: currentTeamMode,
            teamType: isViandanteUser ? 'viandante' : 'scuola'
        };

        // Salvataggio su Firebase
        fanta_db.saveTeam(newTeam).then(() => {
            alert("Squadra creata con successo!");
            // Reset form
            const nameInp = document.querySelector('#view-squadra input[placeholder="Es: I Promessi Sposi"]');
            if (nameInp) nameInp.value = "";
            const clsInp = document.getElementById('team-classe-input');
            if (clsInp) clsInp.value = "";
            teamSelection = { 1: null, 2: null, 3: null, 4: null, 5: null };
            calculateBudget();
            
            renderProfilo();
            navigateTo('view-profilo');
        }).catch(err => {
            console.error("Errore Firebase:", err);
            alert("Errore durante il salvataggio. Verifica la tua connessione.");
        });
        
        // Reset form
        const nameInp2 = document.querySelector('#view-squadra input[placeholder="Es: I Promessi Sposi"]');
        if (nameInp2) nameInp2.value = "";
        const clsInp2 = document.getElementById('team-classe-input');
        if (clsInp2) clsInp2.value = "";
        if (typeof clearDraftSelectionFromLocalStorage === 'function') {
        clearDraftSelectionFromLocalStorage();
    }
    currentTeamMode = null;
        teamSelection = { 1: null, 2: null, 3: null, 4: null, 5: null };

        // Reset mode buttons
        ['terze','seconde','avanzato'].forEach(id => {
            const btn = document.getElementById('mode-btn-' + id);
            if (btn) btn.classList.remove('active-green','active-orange','active-gold');
        });

        // Hide budget + slots
        const budgetContainer = document.getElementById('budget-container');
        const slotsSection = document.getElementById('author-slots-section');
        if (budgetContainer) budgetContainer.style.display = 'none';
        if (slotsSection) slotsSection.style.display = 'none';

        renderRosterSlots();
        updateAuthorCardsSelection();
        calculateBudget();
        
        if (currentUserRole === 'viandante' || currentUserRole === 'fantamico' || currentUserRole === 'studente') {
            navigateTo('view-mia-squadra');
        } else {
            renderProfilo();
            navigateTo('view-profilo');
        }
    });
}

async function renderProfilo() {
    if(!currentUserEmail) return;

    const profAvatarImg = document.getElementById('profilo-avatar-img');
    const profDisplayName = document.getElementById('profilo-display-name');
    const fantaDdUsername = document.getElementById('fanta-dd-username');
    const headerAvatarImg = document.getElementById('header-user-avatar-img');
    const headerUserName = document.getElementById('header-user-name');
    const dropdownUserTitle = document.getElementById('dropdown-user-title');

    const updateAllProfileDisplays = (avatar, name) => {
        if (avatar) {
            if (profAvatarImg) profAvatarImg.src = avatar;
            if (headerAvatarImg) headerAvatarImg.src = avatar;
            window.selectedFantaAvatar = avatar;
            try { 
                localStorage.setItem('fanta_user_avatar', avatar);
                localStorage.setItem('hub_user_avatar', avatar);
            } catch(e) {}
        }
        if (name) {
            if (profDisplayName) profDisplayName.textContent = name;
            if (fantaDdUsername) fantaDdUsername.textContent = name;
            if (headerUserName) headerUserName.textContent = name;
            if (dropdownUserTitle) dropdownUserTitle.textContent = name;
            try { 
                localStorage.setItem('fanta_user_name', name);
                localStorage.setItem('hub_user_name', name);
            } catch(e) {}
        }
    };

    if (profAvatarImg || headerAvatarImg) {
        const cachedAvatar = localStorage.getItem('fanta_user_avatar') || localStorage.getItem('hub_user_avatar') || window.selectedFantaAvatar || 'https://prof-memmo.github.io/prof-memmo-gestione-siti/shared/assets/branding/prof-memmo/prof-memmo-avatar.png';
        const cachedName = localStorage.getItem('fanta_user_name') || (currentUserEmail ? (currentUserEmail === 'prof.memmo@gmail.com' ? 'Prof. Memmo' : currentUserEmail.split('@')[0]) : 'Docente');
        
        updateAllProfileDisplays(cachedAvatar, cachedName);
        
        if (window.db) {
            const authUser = window.auth && window.auth.currentUser;
            const uid = authUser ? authUser.uid : null;

            // 1. Priorità su hub_users (collezione centrale dell'ecosistema)
            let loadedFromHub = false;
            if (uid) {
                try {
                    const hDoc = await window.db.collection('hub_users').doc(uid).get();
                    if (hDoc.exists) {
                        const hData = hDoc.data() || {};
                        const hAvatar = hData.avatar || (hData.anagrafica && hData.anagrafica.avatar);
                        const hName = hData.nome || hData.name || (hData.anagrafica && hData.anagrafica.nome);
                        updateAllProfileDisplays(hAvatar, hName);
                        loadedFromHub = true;
                    }
                } catch(eHub) {
                    console.warn("Hub avatar fetch:", eHub);
                }
            }

            // 2. Fallback su fanta_users
            if (!loadedFromHub && currentUserEmail) {
                window.db.collection('fanta_users').doc(currentUserEmail.toLowerCase()).get().then(d => {
                    if (d.exists) {
                        const data = d.data() || {};
                        const nameToShow = data.nome || data.name || (currentUserEmail === 'prof.memmo@gmail.com' ? 'Prof. Memmo' : currentUserEmail.split('@')[0]);
                        updateAllProfileDisplays(data.avatar, nameToShow);
                    }
                }).catch(() => {});
            }
        }
    }
    
    const allTeams = await getAllTeams();
    const cleanEmailLower = (currentUserEmail || '').toLowerCase().trim();
    const myTeams = allTeams.filter(t => (t.ownerEmail || '').toLowerCase().trim() === cleanEmailLower);
    const myTeamKeySet = new Set(myTeams.map(t => t.docId || t.id));
    
    // Carica anche i team dove il docente è collaboratore (diretto o via classe hub_classes)
    let collabTeams = [];
    try {
        const fetchedCollab = await fanta_db.getCollaboratedTeams(currentUserEmail);
        collabTeams = fetchedCollab.filter(t => !myTeamKeySet.has(t.docId || t.id));
    } catch(e) { /* Query non disponibile se non ci sono indici, ignora silenziosamente */ }

    const squadreList = document.getElementById('profilo-squadre-list');
    if(!squadreList) return;

    // --- Controllo Avviso Limite 4 Squadre per Piano Base ---
    const userPlan = (window.currentUserPiano || 'base').toLowerCase();
    const isBasePlan = !userPlan.includes('docente') && !userPlan.includes('ecosistema') && !userPlan.includes('viandante');
    
    if (isBasePlan && myTeams.length > 4) {
        const warningDiv = document.createElement('div');
        warningDiv.style.cssText = 'background: #ffffe0; border: 2px solid #f59e0b; border-radius: 12px; padding: 1.2rem 1.5rem; margin-bottom: 1.5rem; color: #92400e; font-size: 0.95rem; line-height: 1.6;';
        warningDiv.innerHTML = `
            <strong style="color: #b45309; font-size: 1.05rem;">🔒 Limite Versione Base Raggiunto (${myTeams.length} squadre su max 4 ammesse)</strong><br>
            Il tuo abbonamento per l'anno scolastico precedente è scaduto ed il tuo profilo è attualmente in <b>Versione Base</b>.<br>
            Con la Versione Base puoi mantenere attive <b>al massimo 4 squadre</b> per il campionato di quest'anno. 
            Le prime 4 squadre del tuo elenco parteciperanno regolarmente, oppure puoi <a href="https://prof-memmo.github.io/prof-memmo-gestione-siti/portal.html" target="_blank" style="color: #b45309; font-weight: bold; text-decoration: underline;">rinnovare l'abbonamento nell'Hub</a> per sbloccarle tutte senza limiti!
        `;
        squadreList.parentNode.insertBefore(warningDiv, squadreList);
    }

    // Carica tutti gli studenti una volta sola
    let allStudentsMap = {};
    try {
        const snap = await window.db.collection('fanta_users').where("role", "==", "studente").get();
        snap.docs.forEach(d => { allStudentsMap[d.data().teamId] = allStudentsMap[d.data().teamId] || []; allStudentsMap[d.data().teamId].push(d.data()); });
    } catch(e) { /* ignora */ }

    // Calcoliamo i punteggi globali per determinare le posizioni
    let calculatedLeaderboard = allTeams.map(t => {
        let authPoints = 0;
        const teamMode = t.mode || 'terze';
        const modeCfg = GAME_MODES[teamMode] || GAME_MODES.terze;
        const pool = modeCfg.authors || AUTHORS;

        t.authors.forEach(aid => {
            let author = pool.find(a => a.id === aid);
            if (!author) {
                Object.values(GAME_MODES).forEach(modeCfg => {
                    if (!author && modeCfg.authors) {
                        author = modeCfg.authors.find(x => x.id === aid);
                    }
                });
            }
            if (!author) {
                author = AUTHORS.find(x => x.id === aid);
            }
            if(author && author.isPointsRevealed) authPoints += (author.points || 0);
        });
        return {
            id: t.id,
            points: authPoints + ((t.missionsCompleted || 0) * 5)
        };
    });
    calculatedLeaderboard.sort((a, b) => b.points - a.points);

    // Helper: renderizza una singola card squadra
    function renderTeamCard(team, isCollaborated) {
        const teamMode = team.mode || 'terze';
        const modeCfg = GAME_MODES[teamMode] || GAME_MODES.terze;
        const currentPool = modeCfg.authors || AUTHORS;

        let rank = calculatedLeaderboard.findIndex(s => s.id === team.id) + 1;
        let authPts = 0;
        team.authors.forEach(aid => {
            let a = currentPool.find(x => x.id === aid);
            if (!a) {
                Object.values(GAME_MODES).forEach(modeCfg => {
                    if (!a && modeCfg.authors) {
                        a = modeCfg.authors.find(x => x.id === aid);
                    }
                });
            }
            if (!a) {
                a = AUTHORS.find(x => x.id === aid);
            }
            if(a && a.isPointsRevealed) authPts += (a.points || 0);
        });
        let misPts = (team.missionsCompleted || 0) * 5;
        const modeBadgeHtml = `<span class="mode-badge ${modeCfg.colorClass}">${modeCfg.emoji} ${modeCfg.shortLabel}</span>`;
        const collabBadge = isCollaborated ? ' <span class="badge" style="background:#0284c7; color:#fff; font-size:0.7rem; margin-left:8px; padding:2px 6px; border-radius:4px; font-family:sans-serif; vertical-align:middle;">Docente Collaboratore</span>' : '';
        // Autori in questa squadra
        let autoriSection = '';
        if (team.authors && team.authors.length > 0) {
            const autoriRows = team.authors.map(aid => {
                let author = currentPool.find(x => x.id === aid);
                if (!author) {
                    Object.values(GAME_MODES).forEach(modeCfg => {
                        if (!author && modeCfg.authors) {
                            author = modeCfg.authors.find(x => x.id === aid);
                        }
                    });
                }
                if (!author) {
                    author = AUTHORS.find(x => x.id === aid);
                }
                if (!author) return '';
                
                const ptsLabel = author.isPointsRevealed 
                    ? `<span style="font-weight:bold; color:var(--primary-color);">${author.points} pt</span>`
                    : `<span style="font-size:0.75rem; color:var(--text-muted);"><i class="fa-solid fa-eye-slash" title="Punti non ancora rivelati"></i> ? pt</span>`;
                
                return `
                    <div style="display:flex; align-items:center; justify-content:space-between; padding:6px 0; border-bottom:1px solid rgba(255,255,255,0.03);">
                        <div style="display:flex; align-items:center; gap:8px;">
                            <img src="${author.image}" alt="${author.name}" style="width:28px; height:28px; border-radius:50%; object-fit:cover; border:1px solid var(--primary-color); background:#fff;">
                            <span style="font-size:0.8rem; font-weight:500; color:var(--text-main);">${author.name}</span>
                        </div>
                        <div style="display:flex; align-items:center; gap:10px;">
                            <span style="font-size:0.7rem; color:var(--text-muted);">${author.cost || author.points || 0} €</span>
                            ${ptsLabel}
                        </div>
                    </div>
                `;
            }).join('');

            autoriSection = `
                <details style="margin-top:6px; margin-bottom:6px; width:100%; border-top:1px solid rgba(255,255,255,0.05); padding-top:8px;">
                    <summary style="font-size:0.78rem; cursor:pointer; color:var(--primary-color); font-weight:600; user-select:none; margin-bottom:6px; display:flex; align-items:center; gap:5px;">
                        <i class="fa-solid fa-feather-pointed"></i> Autori Schierati (${team.authors.length}/5)
                    </summary>
                    <div style="padding-left:4px; max-height: 250px; overflow-y: auto;">
                        ${autoriRows}
                    </div>
                </details>
            `;
        } else {
            autoriSection = `
                <div style="font-size:0.75rem; color:var(--text-muted); padding:8px 0; border-top:1px solid rgba(255,255,255,0.05); width:100%;">
                    <i class="fa-solid fa-triangle-exclamation"></i> Nessun autore ancora schierato in questa squadra.
                </div>
            `;
        }

        const isDocente = currentUserRole === 'docente' || currentUserRole === 'teacher' || currentUserEmail === 'prof.memmo@gmail.com';
        
        let docentiSection = '';
        let studentiSection = '';
        let codiceSection = '';
        let azioniSection = '';

        if (isDocente) {
            // Studenti iscritti/assegnati a questa squadra (da team.members o fallback allStudentsMap)
            const membersList = Array.isArray(team.members) && team.members.length > 0 
                ? team.members 
                : (allStudentsMap[team.id] || []);

            if (membersList.length > 0) {
                const studentiRows = membersList.map(m => {
                    const mName = typeof m === 'object' ? (m.displayName || m.name || m.nickname || m.email) : m;
                    const mAvatar = typeof m === 'object' && m.avatar ? (m.avatar.includes('/') ? m.avatar : `assets/avatars/${m.avatar}`) : 'assets/avatars/6.png';
                    return `
                        <div style="display:flex; justify-content:space-between; align-items:center; padding:5px 0; border-bottom:1px solid rgba(255,255,255,0.03);">
                            <div style="display:flex; align-items:center; gap:8px;">
                                <img src="${mAvatar}" style="width:18px; height:18px; border-radius:50%; object-fit:cover;">
                                <span style="font-size:0.8rem; font-weight:500; color:var(--text-main);">${mName}</span>
                            </div>
                        </div>
                    `;
                }).join('');

                studentiSection = `
                    <details style="margin-top:6px; margin-bottom:6px; width:100%; border-top:1px solid rgba(255,255,255,0.05); padding-top:8px;">
                        <summary style="font-size:0.78rem; cursor:pointer; color:var(--primary-color); font-weight:600; user-select:none; margin-bottom:6px; display:flex; align-items:center; gap:5px;">
                            <i class="fa-solid fa-users"></i> Studenti Assegnati (${membersList.length}/5)
                        </summary>
                        <div style="padding-left:4px; max-height: 200px; overflow-y: auto;">
                            ${studentiRows}
                        </div>
                    </details>
                `;
            } else {
                studentiSection = `
                    <div style="font-size:0.75rem; color:var(--text-muted); padding:8px 0; border-top:1px solid rgba(255,255,255,0.05); width:100%;">
                        <i class="fa-solid fa-circle-info"></i> Nessuno studente ancora assegnato (0/5).
                    </div>
                `;
            }

            // Nessun codiceSection: i codici squadra non servono più con il flusso unificato dell'Hub
            codiceSection = '';

            // Sezione Azioni Docente con link rapido a Composizione
            azioniSection = `
                <div style="display:flex; flex-wrap:wrap; gap:8px; width:100%; margin-top:4px; border-top:1px solid rgba(255,255,255,0.05); padding-top:8px;">
                    <button class="btn btn-secondary" style="flex:1; min-width:90px; padding:6px 8px; font-size:0.75rem; border-radius:8px; background:rgba(212,175,55,0.12); border:1px solid var(--accent-gold); color:var(--accent-gold);" 
                        onclick="switchDocenteTab('composizione');">
                        <i class="fa-solid fa-people-group"></i> Componi
                    </button>
                    <button class="btn btn-secondary" style="flex:1; min-width:80px; padding:6px 8px; font-size:0.75rem; border-radius:8px; background:rgba(255,255,255,0.03);" 
                        onclick="docenteModificaSquadra('${team.id}', '${team.name.replace(/'/g, "\\'")}', '${(team.classe || '').replace(/'/g, "\\'")}')">
                        <i class="fa-solid fa-pen-to-square"></i> Modifica
                    </button>
                    <button class="btn btn-danger" style="flex:1; min-width:80px; padding:6px 8px; font-size:0.75rem; border-radius:8px; background:rgba(230, 57, 70, 0.1); border:1px solid rgba(230, 57, 70, 0.2); color:#e63946;" 
                        onclick="docenteEliminaSquadra('${team.id}', '${team.name.replace(/'/g, "\\'")}')">
                        <i class="fa-solid fa-trash-can"></i> Elimina
                    </button>
                </div>`;
        } else {
            // Per il Viandante / Giocatore Singolo: interfaccia pulita senza codici studenti né collaboratori
            azioniSection = `
                <div style="display:flex; flex-wrap:wrap; gap:8px; width:100%; margin-top:4px; border-top:1px solid rgba(255,255,255,0.05); padding-top:8px;">
                    <button class="btn btn-secondary" style="flex:1; min-width:80px; padding:6px 8px; font-size:0.75rem; border-radius:8px; background:rgba(255,255,255,0.03);" 
                        onclick="docenteModificaSquadra('${team.id}', '${team.name.replace(/'/g, "\\'")}', '${(team.classe || '').replace(/'/g, "\\'")}')">
                        <i class="fa-solid fa-pen-to-square"></i> Modifica
                    </button>
                    <button class="btn btn-danger" style="flex:1; min-width:80px; padding:6px 8px; font-size:0.75rem; border-radius:8px; background:rgba(230, 57, 70, 0.1); border:1px solid rgba(230, 57, 70, 0.2); color:#e63946;" 
                        onclick="docenteEliminaSquadra('${team.id}', '${team.name.replace(/'/g, "\\'")}')">
                        <i class="fa-solid fa-trash-can"></i> Elimina
                    </button>
                </div>`;
        }

        return `
            <div class="card" style="margin:0; padding:12px; flex-direction:column; align-items:flex-start; gap:8px; width:100%;">
                <div style="width:100%;">
                    <div style="font-family: var(--font-heading); font-weight:bold; color:#f5c53c; font-size:1.35rem; line-height:1.2; text-shadow: 0 1px 4px rgba(0,0,0,0.4); width:100%;">${team.name}${collabBadge}</div>
                    <div style="font-size:0.75rem; color:var(--text-muted); margin-top:4px; line-height:1.35;">
                        <div style="color:var(--text-main); font-weight:500;"><i class="fa-solid fa-users" style="font-size:0.68rem; margin-right:4px;"></i> Classe: <strong>${team.classe || 'N/A'}</strong></div>
                        <div style="font-size:0.7rem; color:var(--text-muted); margin-top:2px;">Campionato: ${modeCfg.emoji} ${modeCfg.shortLabel}</div>
                    </div>
                </div>
                
                <div style="display:flex; justify-content:space-between; align-items:center; width:100%; background:rgba(255, 255, 255, 0.02); border:1px solid rgba(255, 255, 255, 0.05); padding:6px 10px; border-radius:8px; margin-bottom:4px; font-size:0.8rem;">
                    <div style="text-align:left; flex:1;">
                        <span style="color:var(--text-muted); display:block; font-size:0.6rem; text-transform:uppercase; letter-spacing:0.5px;">Autori</span>
                        <span style="font-weight:bold; color:var(--text-main); font-size:0.95rem;">${authPts} pt</span>
                    </div>
                    <div style="text-align:left; flex:1; border-left:1px solid rgba(255,255,255,0.08); padding-left:10px;">
                        <span style="color:var(--text-muted); display:block; font-size:0.6rem; text-transform:uppercase; letter-spacing:0.5px;">Missioni</span>
                        <span style="font-weight:bold; color:var(--text-main); font-size:0.95rem;">${misPts} pt</span>
                    </div>
                    <div style="text-align:left; flex:1.2; border-left:1px solid rgba(255,255,255,0.08); padding-left:10px;">
                        <span style="color:var(--text-muted); display:block; font-size:0.6rem; text-transform:uppercase; letter-spacing:0.5px;">Totale</span>
                        <span style="font-weight:bold; color:var(--primary-color); font-size:0.95rem;">${authPts + misPts} pt</span>
                    </div>
                    <div style="text-align:right; flex:1; border-left:1px solid rgba(255,255,255,0.08); padding-left:10px;">
                        <span style="color:var(--text-muted); display:block; font-size:0.6rem; text-transform:uppercase; letter-spacing:0.5px;">Posizione</span>
                        <span style="font-weight:bold; color:#f5c53c; font-size:0.95rem;">#${rank}</span>
                    </div>
                </div>

                ${autoriSection}
                ${docentiSection}
                ${studentiSection}
                ${codiceSection}
                ${azioniSection}
            </div>`;
    }

    squadreList.innerHTML = '';
    if(myTeams.length === 0 && collabTeams.length === 0) {
        squadreList.innerHTML = '<div class="glass" style="padding:20px; text-align:center; grid-column: 1 / -1; width: 100%;"><i>Nessuna squadra creata. Premi il tasto sopra per iniziare!</i></div>';
    } else {
        myTeams.forEach(team => { squadreList.innerHTML += renderTeamCard(team, false); });
        collabTeams.forEach(team => { squadreList.innerHTML += renderTeamCard(team, true); });
    }

    // Aggiorna le missioni convalidate del profilo docente
    const profMisList = document.getElementById('profilo-missioni-list');
    if(profMisList) {
        profMisList.innerHTML = '<i>Caricamento missioni convalidate...</i>';
        try {
            // Ottieni tutte le missioni convalidate
            const snap = await window.db.collection('fanta_missions').where("status", "==", "approved").get();
            const approvedMissions = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            
            // Filtra solo quelle delle squadre dell'utente (proprietario o collaboratore)
            const myTeamIds = [...myTeams, ...collabTeams].map(t => t.id);
            const myApproved = approvedMissions.filter(m => myTeamIds.includes(m.teamId));
            
            if(myApproved.length === 0) {
                profMisList.innerHTML = '<i>Nessuna missione convalidata.</i>';
            } else {
                profMisList.innerHTML = '';
                myApproved.forEach(m => {
                    const t = [...myTeams, ...collabTeams].find(x => x.id === m.teamId);
                    const teamName = t ? t.name : 'Squadra Sconosciuta';
                    profMisList.innerHTML += `
                        <div class="glass" style="padding:10px; margin-bottom:8px; border-left:3px solid var(--primary-color); display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <div style="font-weight:bold; font-size:0.9rem;">${m.titolo}</div>
                                <small style="color:var(--text-muted);"><i class="fa-solid fa-users"></i> ${teamName}</small>
                            </div>
                            <div style="font-size:0.75rem; color:var(--primary-color); font-weight:bold;"><i class="fa-solid fa-circle-check"></i> Convalidata (+5 pt)</div>
                        </div>
                    `;
                });
            }
        } catch(e) {
            console.error("Errore nel caricamento delle missioni convalidate:", e);
            profMisList.innerHTML = '<i>Errore nel caricamento delle missioni.</i>';
        }
    }

    renderNotifiche();
}

window.docenteModificaSquadra = async function(teamId, currentName, currentClasse) {
    const newName = prompt("Modifica il nome della squadra:", currentName);
    if (newName === null) return;
    if (!newName.trim()) { alert("Il nome della squadra non può essere vuoto."); return; }
    
    const newClasse = prompt("Modifica la classe (es: 3D):", currentClasse);
    if (newClasse === null) return;
    
    try {
        await fanta_db.updateTeam(teamId, {
            name: newName.trim(),
            classe: newClasse.trim()
        });
        alert("Squadra modificata con successo!");
        renderProfilo();
    } catch (e) {
        console.error(e);
        alert("Errore durante la modifica della squadra: " + e.message);
    }
};

window.docenteEliminaSquadra = async function(teamId, teamName) {
    if (!confirm(`Sei sicuro di voler eliminare definitivamente la squadra "${teamName}"? Questa azione non può essere annullata.`)) return;
    try {
        await fanta_db.deleteTeam(teamId);
        alert("Squadra eliminata con successo!");
        renderProfilo();
    } catch (e) {
        console.error(e);
        alert("Errore durante l'eliminazione della squadra: " + e.message);
    }
};

// Associazione collaboratore via codice squadra (es. ALFA24)
window.uniscitiComeCollaboratore = async function() {
    const input = document.getElementById('unisciti-squadra-codice');
    if (!input) return;
    const code = input.value.trim().toUpperCase();
    if (!code) {
        alert("Per favore, inserisci un codice squadra.");
        return;
    }

    if (!currentUserEmail) {
        alert("Devi essere autenticato come docente per eseguire questa azione.");
        return;
    }

    try {
        const snap = await window.db.collection('fanta_teams').where('joinCode', '==', code).get();
        if (snap.empty) {
            alert("Nessuna squadra trovata con il codice specificato.");
            return;
        }

        const teamDoc = snap.docs[0];
        const teamData = teamDoc.data();
        
        if (teamData.ownerEmail && teamData.ownerEmail.toLowerCase() === currentUserEmail.toLowerCase()) {
            alert("Sei già il proprietario di questa squadra!");
            return;
        }

        const collaboratori = teamData.collaboratori || [];
        if (collaboratori.map(e => e.toLowerCase()).includes(currentUserEmail.toLowerCase())) {
            alert("Fai già parte dei collaboratori di questa squadra!");
            return;
        }

        await window.db.collection('fanta_teams').doc(teamDoc.id).update({
            collaboratori: firebase.firestore.FieldValue.arrayUnion(currentUserEmail)
        });

        alert(`Sei stato aggiunto come collaboratore alla squadra "${teamData.name}"!`);
        input.value = '';
        
        renderProfilo();
    } catch (e) {
        console.error(e);
        alert("Errore durante l'associazione: " + e.message);
    }
};

// Sposta studente da pagina profilo docente (usa stessa modal dell'admin se disponibile)
window.profiloSpostaStudente = async function(studentEmail, currentTeamId, currentTeamName) {
    // Se siamo in admin.html usa la modal admin, altrimenti usa prompt
    const modal = document.getElementById('modal-sposta-studente');
    if (modal) {
        window.apriSpostaStudente(studentEmail, currentTeamId, currentTeamName);
        return;
    }
    // Fallback semplice per index.html (senza modal dedicata)
    const allTeams = await getAllTeams();
    const altre = allTeams.filter(t => t.id !== currentTeamId);
    if (altre.length === 0) { alert('Nessun\'altra squadra disponibile.'); return; }
    const opzioni = altre.map((t, i) => `${i + 1}. ${t.name} (${t.classe || ''})`).join('\n');
    const scelta = prompt(`Sposta ${studentEmail} da "${currentTeamName}" a quale squadra?\n\n${opzioni}\n\nInserisci il numero:`);
    const idx = parseInt(scelta) - 1;
    if (isNaN(idx) || idx < 0 || idx >= altre.length) { alert('Scelta non valida.'); return; }
    const dest = altre[idx];
    try {
        const destMembers = await fanta_db.getStudentsInTeam(dest.id);
        if (destMembers.length >= 5) {
            alert(`Impossibile spostare lo studente: "${dest.name}" ha già raggiunto la capienza massima (${destMembers.length}/5).`);
            return;
        }

        await fanta_db.moveStudent(studentEmail, dest.id, dest.joinCode || '');
        alert(`Studente spostato in "${dest.name}"!`);
        renderProfilo();
    } catch (e) {
        alert('Errore: ' + e.message);
    }
};

async function renderNotifiche() {
    const list = document.getElementById('profilo-notifiche-list');
    const badge = document.getElementById('notification-badge');
    if(!currentUserEmail) return;
    
    if(list) list.innerHTML = '<p class="text-center">Caricamento notifiche...</p>';
    
    try {
        const allTeams = await fanta_db.getTeams();
        
        let pendingMissions = [];
        if (currentUserEmail === 'prof.memmo@gmail.com') {
            try {
                pendingMissions = await fanta_db.getPendingMissions();
            } catch (err) {
                console.warn("getPendingMissions failed: ", err);
            }
        }

        // Rileva le notifiche di convalida/rifiuto missioni per i docenti/fantamici
        let unseenMissions = [];
        if (currentUserEmail !== 'prof.memmo@gmail.com') {
            const myTeams = allTeams.filter(t => t.ownerEmail === currentUserEmail);
            const myTeamIds = myTeams.map(t => t.id);
            let collabTeams = [];
            try {
                collabTeams = await fanta_db.getCollaboratedTeams(currentUserEmail);
            } catch(e) {}
            const allMyTeamIds = [...myTeamIds, ...collabTeams.map(t => t.id)];

            if (allMyTeamIds.length > 0) {
                try {
                    const snap = await window.db.collection('fanta_missions')
                        .where("teamId", "in", allMyTeamIds.slice(0, 30))
                        .get();
                    const myMissions = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
                        .filter(m => m.status === 'approved' || m.status === 'rejected');
                    
                    const seenMissionsStr = localStorage.getItem('fanta_seen_missions') || '[]';
                    let seenMissions = [];
                    try {
                        seenMissions = JSON.parse(seenMissionsStr);
                    } catch(e) {
                        seenMissions = [];
                    }
                    
                    myMissions.forEach(m => {
                        if (!seenMissions.includes(m.id)) {
                            unseenMissions.push(m);
                        }
                    });
                } catch (err) {
                    console.warn("getMissions for notifications failed: ", err);
                }
            }
        }
        
        // Rileva le nuove schede autore non lette
        const unseenSchede = [];
        const seenSchedeStr = localStorage.getItem('fanta_seen_schede') || '[]';
        let seenSchede = [];
        try {
            seenSchede = JSON.parse(seenSchedeStr);
        } catch(e) {
            seenSchede = [];
        }
        
        // Raccogli tutte le schede revealed in tutte le modalità attive
        if (typeof GAME_MODES !== 'undefined') {
            Object.keys(GAME_MODES).forEach(modeKey => {
                const modeCfg = GAME_MODES[modeKey];
                if (modeCfg && modeCfg.authors) {
                    modeCfg.authors.forEach(author => {
                        if (author.isSchedaRevealed && !seenSchede.includes(author.id)) {
                            // Evita duplicati se lo stesso autore è in più modalità
                            if (!unseenSchede.find(x => x.id === author.id)) {
                                unseenSchede.push({
                                    id: author.id,
                                    name: author.name,
                                    modeLabel: modeCfg.label,
                                    modeKey: modeKey,
                                    image: author.image,
                                    schedaHTML: !!author.schedaHTML
                                });
                            }
                        }
                    });
                }
            });
        }
        
        const totalNotifications = unseenSchede.length + pendingMissions.length + unseenMissions.length;
        
        // Aggiorna Badge Header Globale
        const headerBadge = document.getElementById('header-notification-badge');
        const dropdownBadge = document.getElementById('dropdown-notif-badge');
        if (headerBadge) {
            if (totalNotifications > 0) {
                headerBadge.textContent = totalNotifications;
                headerBadge.style.display = 'inline-flex';
            } else {
                headerBadge.style.display = 'none';
            }
        }
        if (dropdownBadge) {
            if (totalNotifications > 0) {
                dropdownBadge.textContent = totalNotifications;
                dropdownBadge.style.display = 'inline-flex';
            } else {
                dropdownBadge.style.display = 'none';
            }
        }

        // Aggiorna Badge Campanella Admin / Locale
        if(badge) {
            if(totalNotifications > 0) {
                badge.textContent = totalNotifications;
                badge.style.display = 'flex';
            } else {
                badge.style.display = 'none';
            }
        }

        // Aggiorna Badge Tab Profilo
        const tabBadge = document.getElementById('tab-notification-badge');
        if(tabBadge) {
            if(totalNotifications > 0) {
                tabBadge.style.display = 'block';
            } else {
                tabBadge.style.display = 'none';
            }
        }
        
        if(list) {
            list.innerHTML = '';
            if(totalNotifications === 0) {
                list.innerHTML = '<i style="display:block; text-align:center; padding:15px 0;">Nessuna nuova notifica.</i>';
                return;
            }
            
            // Mostra le nuove schede autore pubblicate
            unseenSchede.forEach(item => {
                let actionAttr = '';
                let actionBtn = '';
                if (item.schedaHTML) {
                    actionAttr = `onclick="document.getElementById('notifiche-modal').style.display='none'; segnaSchedaComeVisto('${item.id}'); openAuthorSchedaModal('${item.id}', '${item.modeKey}')"`;
                    actionBtn = `<button class="btn" style="padding:5px 12px; font-size:0.75rem; width:auto; background:var(--primary-color);">Apri Scheda</button>`;
                } else {
                    actionAttr = `onclick="document.getElementById('notifiche-modal').style.display='none'; segnaSchedaComeVisto('${item.id}'); window.open('schede/${item.id}.pdf', '_blank')"`;
                    actionBtn = `<button class="btn" style="padding:5px 12px; font-size:0.75rem; width:auto; background:var(--primary-color);"><i class="fa-solid fa-file-pdf"></i> Apri PDF</button>`;
                }
                
                list.innerHTML += `
                    <div style="background:rgba(141, 160, 63, 0.1); padding:12px; border-radius:8px; border-left:3px solid var(--primary-color); font-size:0.85rem; margin-bottom:10px;">
                        <p style="margin:0 0 10px 0;">🔔 <b>Nuova Scheda!</b> È stata pubblicata la scheda di <b>${item.name}</b> in <i>${item.modeLabel}</i>.</p>
                        <div style="display:flex; gap:10px; align-items:center;">
                            <div ${actionAttr} style="display:inline-block;">
                                ${actionBtn}
                            </div>
                            <button class="btn btn-secondary" style="padding:5px 12px; font-size:0.75rem; width:auto;" onclick="segnaSchedaComeVisto('${item.id}')"><i class="fa-solid fa-check"></i> Letta</button>
                        </div>
                    </div>
                `;
            });

            // 3. Mostra le missioni in attesa per l'admin
            if (currentUserEmail === 'prof.memmo@gmail.com' && pendingMissions.length > 0) {
                const allTeams = await fanta_db.getTeams();
                pendingMissions.forEach(m => {
                    const t = allTeams.find(x => x.id === m.teamId);
                    const teamName = t ? t.name : 'Squadra Sconosciuta';
                    list.innerHTML += `
                        <div style="background:rgba(245, 197, 60, 0.1); padding:12px; border-radius:8px; border-left:3px solid var(--accent-gold); font-size:0.85rem; margin-bottom:10px;">
                            <p style="margin:0 0 10px 0;">🚀 <b>Nuova Missione!</b> La squadra <b>${teamName}</b> ha caricato la missione: "<i>${m.titolo}</i>"</p>
                            <div style="display:flex; gap:10px;">
                                <button class="btn" style="padding:5px 12px; font-size:0.75rem; width:auto; background:var(--accent-gold); color:var(--bg-dark);" onclick="document.getElementById('notifiche-modal').style.display='none'; window.approvaMissioneDaNotifica('${m.id}', '${m.teamId}')">Approva</button>
                                <button class="btn btn-secondary" style="padding:5px 12px; font-size:0.75rem; width:auto;" onclick="document.getElementById('notifiche-modal').style.display='none'; window.rifiutaMissioneDaNotifica('${m.id}')">Rifiuta</button>
                            </div>
                        </div>
                    `;
                });
            }

            // 4. Mostra le notifiche di convalida/rifiuto missioni per il docente/fantamico
            if (currentUserEmail !== 'prof.memmo@gmail.com' && unseenMissions.length > 0) {
                unseenMissions.forEach(m => {
                    const t = allTeams.find(x => x.id === m.teamId);
                    const teamName = t ? t.name : 'Squadra Sconosciuta';
                    const isApproved = m.status === 'approved';
                    const bg = isApproved ? 'rgba(141, 160, 63, 0.1)' : 'rgba(230, 57, 70, 0.1)';
                    const border = isApproved ? 'var(--primary-color)' : '#e63946';
                    const titleText = isApproved 
                        ? `✅ <b>Missione Convalidata!</b> La missione "<i>${m.titolo}</i>" per la squadra <b>${teamName}</b> è stata approvata! (+5 punti)` 
                        : `❌ <b>Missione Respinta!</b> La missione "<i>${m.titolo}</i>" per la squadra <b>${teamName}</b> non è stata approvata.`;
                    
                    list.innerHTML += `
                        <div style="background:${bg}; padding:12px; border-radius:8px; border-left:3px solid ${border}; font-size:0.85rem; margin-bottom:10px;">
                            <p style="margin:0 0 10px 0;">${titleText}</p>
                            <button class="btn btn-secondary" style="padding:5px 12px; font-size:0.75rem; width:auto;" onclick="window.segnaMissioneNotificaVisto('${m.id}')"><i class="fa-solid fa-check"></i> Ho capito</button>
                        </div>
                    `;
                });
            }
        }
    } catch (e) {
        console.error("Errore caricamento notifiche:", e);
        if(list) list.innerHTML = '<i>Errore nel caricamento delle notifiche.</i>';
    }
}

window.segnaSchedaComeVisto = function(authorId) {
    const seenSchedeStr = localStorage.getItem('fanta_seen_schede') || '[]';
    let seenSchede = [];
    try {
        seenSchede = JSON.parse(seenSchedeStr);
    } catch(e) {
        seenSchede = [];
    }
    if(!seenSchede.includes(authorId)) {
        seenSchede.push(authorId);
        localStorage.setItem('fanta_seen_schede', JSON.stringify(seenSchede));
    }
    renderNotifiche();
    if(typeof populateSchede === 'function') populateSchede();
};

window.resetNotificheLette = function() {
    localStorage.removeItem('fanta_seen_schede');
    alert("Notifiche resettate con successo! Ora le schede pubblicate verranno mostrate di nuovo come non lette.");
    renderNotifiche();
    if(typeof populateSchede === 'function') populateSchede();
};

window.segnaTuttiAutoriRivelatiComeVisti = function() {
    const seenSchedeStr = localStorage.getItem('fanta_seen_schede') || '[]';
    let seenSchede = [];
    try {
        seenSchede = JSON.parse(seenSchedeStr);
    } catch(e) {
        seenSchede = [];
    }
    
    let updated = false;
    if (typeof GAME_MODES !== 'undefined') {
        Object.keys(GAME_MODES).forEach(modeKey => {
            const modeCfg = GAME_MODES[modeKey];
            if (modeCfg && modeCfg.authors) {
                modeCfg.authors.forEach(a => {
                    if (a.isSchedaRevealed && !seenSchede.includes(a.id)) {
                        seenSchede.push(a.id);
                        updated = true;
                    }
                });
            }
        });
    }
    
    if (updated) {
        localStorage.setItem('fanta_seen_schede', JSON.stringify(seenSchede));
        renderNotifiche();
    }
};

window.approvaMissioneDaNotifica = async function(mid, tid) {
    if(typeof window.approvaMissione === 'function') {
        await window.approvaMissione(mid, tid);
        if (typeof renderNotifiche === 'function') renderNotifiche();
    }
};

window.rifiutaMissioneDaNotifica = async function(mid) {
    if(typeof window.rifiutaMissione === 'function') {
        await window.rifiutaMissione(mid);
        if (typeof renderNotifiche === 'function') renderNotifiche();
    }
};

window.segnaMissioneNotificaVisto = function(mid) {
    const seenMissionsStr = localStorage.getItem('fanta_seen_missions') || '[]';
    let seenMissions = [];
    try {
        seenMissions = JSON.parse(seenMissionsStr);
    } catch(e) {
        seenMissions = [];
    }
    if(!seenMissions.includes(mid)) {
        seenMissions.push(mid);
        localStorage.setItem('fanta_seen_missions', JSON.stringify(seenMissions));
    }
    renderNotifiche();
    if(typeof renderProfilo === 'function') renderProfilo();
};

window.segnaTutteNotificheComeLette = async function() {
    // 1. Segna tutti gli autori rivelati come letti
    if (typeof window.segnaTuttiAutoriRivelatiComeVisti === 'function') {
        window.segnaTuttiAutoriRivelatiComeVisti();
    }

    // 2. Segna tutte le missioni convalidate/rifiutate come lette
    if (currentUserEmail && currentUserEmail !== 'prof.memmo@gmail.com') {
        try {
            const allTeams = await fanta_db.getTeams();
            const myTeams = allTeams.filter(t => t.ownerEmail === currentUserEmail);
            const myTeamIds = myTeams.map(t => t.id);
            let collabTeams = [];
            try {
                collabTeams = await fanta_db.getCollaboratedTeams(currentUserEmail);
            } catch(e) {}
            const allMyTeamIds = [...myTeamIds, ...collabTeams.map(t => t.id)];

            if (allMyTeamIds.length > 0) {
                const snap = await window.db.collection('fanta_missions')
                    .where("teamId", "in", allMyTeamIds.slice(0, 30))
                    .get();
                const myMissions = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
                    .filter(m => m.status === 'approved' || m.status === 'rejected');
                
                const seenMissionsStr = localStorage.getItem('fanta_seen_missions') || '[]';
                let seenMissions = [];
                try {
                    seenMissions = JSON.parse(seenMissionsStr);
                } catch(e) {
                    seenMissions = [];
                }
                
                myMissions.forEach(m => {
                    if (!seenMissions.includes(m.id)) {
                        seenMissions.push(m.id);
                    }
                });
                localStorage.setItem('fanta_seen_missions', JSON.stringify(seenMissions));
            }
        } catch (e) {
            console.error("Errore segna tutte come lette:", e);
        }
    }

    renderNotifiche();
    if(typeof renderProfilo === 'function') renderProfilo();
};

window.apriNotificheModal = function() {
    const modal = document.getElementById('notifiche-modal');
    if (modal) {
        modal.style.display = 'flex';
        renderNotifiche();
    }
};

async function shareInvite(options = {}) {
    // options: { type: 'general'|'student', code, teamName }
    const showcaseUrl = "https://prof-memmo.github.io/games/";
    const fantaUrl = "https://prof-memmo.github.io/fantaletteratura/";
    
    let targetUrl = showcaseUrl;
    let shareTitle = "Ecosistema Didattico Prof. Memmo";
    let shareText = "Ti consiglio di dare un'occhiata all'Ecosistema Didattico del Prof. Memmo: giochi didattici interattivi, sfide e materiali per la scuola!";
    
    if (options.type === 'student') {
        targetUrl = fantaUrl;
        shareTitle = `Unisciti alla squadra ${options.teamName}`;
        shareText = `Ciao! Unisciti alla mia squadra ${options.teamName} su Fantaletteratura. \nUsa il codice: ${options.code}\nEntra qui: ${fantaUrl}`;
    }

    const fullShareText = (options.type === 'student') ? shareText : (shareText + `\n\n🔗 Scopri di più qui: ${targetUrl}`);

    // Se disponibile API di sistema (Mobile)
    if (navigator.share) {
        try {
            await navigator.share({
                title: shareTitle,
                text: fullShareText,
                url: targetUrl
            });
            return;
        } catch (err) {
            console.log("Share API fallita o annullata", err);
        }
    }

    // Fallback: Modale Custom (Desktop)
    const modal = document.getElementById('share-modal');
    if (!modal) return;

    document.getElementById('share-modal-title').textContent = shareTitle;
    document.getElementById('share-modal-desc').textContent = (options.type === 'student' ? "Condividi il codice con i tuoi studenti!" : "Fai conoscere l'Ecosistema Didattico ai tuoi colleghi!");

    // Configura i link
    const encodedFullText = encodeURIComponent(fullShareText);
    const encodedUrl = encodeURIComponent(targetUrl);

    const waEl = document.getElementById('share-wa');
    if (waEl) waEl.href = `https://wa.me/?text=${encodedFullText}`;
    
    const crEl = document.getElementById('share-classroom');
    if (crEl) crEl.href = `https://classroom.google.com/u/0/share?url=${encodedUrl}`;
    
    const teamsEl = document.getElementById('share-teams');
    if (teamsEl) teamsEl.href = `https://teams.microsoft.com/share?href=${encodedUrl}&msgText=${encodedFullText}`;

    window.currentShareText = fullShareText; // Per copia link
    modal.style.display = 'block';
}

function copyShareLink() {
    const textToCopy = window.currentShareText || "Ecosistema Didattico Prof. Memmo: https://prof-memmo.github.io/games/";
    navigator.clipboard.writeText(textToCopy).then(() => {
        alert("Link e messaggio copiati negli appunti!");
    });
}

function openInviteModal() {
    shareInvite({ type: 'general' });
}

/* =========================================
   MISSIONI (USER SIDE)
========================================= */

async function renderMissioniUtente() {
    if(!currentUserEmail) return;
    
    // 1. Popola la select delle squadre nel modale (solo squadre scolastiche per Articolo 5)
    const select = document.getElementById('missione-squadra-select');
    const allTeams = await getAllTeams();
    const cleanEmailLower = (currentUserEmail || '').toLowerCase().trim();
    const ownedSchoolTeams = allTeams.filter(t => (t.ownerEmail || '').toLowerCase().trim() === cleanEmailLower && (t.teamType || (window.getTeamType ? window.getTeamType(t) : 'scuola')) === 'scuola');
    let collabSchoolTeams = [];
    try {
        const collabAll = await fanta_db.getCollaboratedTeams(currentUserEmail);
        collabSchoolTeams = collabAll.filter(t => (t.teamType || (window.getTeamType ? window.getTeamType(t) : 'scuola')) === 'scuola');
    } catch(e) {}
    const missionTeamMap = new Map();
    [...ownedSchoolTeams, ...collabSchoolTeams].forEach(t => {
        const key = t.docId || t.id;
        if (key && !missionTeamMap.has(key)) missionTeamMap.set(key, t);
    });
    const myTeams = Array.from(missionTeamMap.values());
    
    if(select) {
        select.innerHTML = '<option value="">-- Seleziona una squadra scolastica --</option>';
        myTeams.forEach(t => {
            select.innerHTML += `<option value="${t.id}">${t.name} (${t.classe || 'Classe'})</option>`;
        });
    }
    
    // 2. Render missioni in attesa (pending) per le squadre dell'utente loggato
    const list = document.getElementById('missioni-pending-list');
    if(list) {
        list.innerHTML = '';
        const pending = await fanta_db.getPendingMissions();
        const myTeamsIds = myTeams.map(t => t.id);
        const myPending = pending.filter(m => myTeamsIds.includes(m.teamId));
        
        if(myPending.length === 0) {
            list.innerHTML = '<div class="glass" style="padding:15px; text-align:center; color:var(--text-muted); font-size:0.85rem;"><i>Nessuna missione in coda. Inviandone una apparirà qui!</i></div>';
        } else {
            myPending.forEach(m => {
                let teamObj = myTeams.find(t => t.id === m.teamId);
                let teamName = teamObj ? teamObj.name : "Squadra Sconosciuta";
                list.innerHTML += `
                    <div class="glass" style="padding:15px; margin-bottom:10px; border-left:4px solid #f5c53c; display:flex; justify-content:space-between; align-items:center;">
                        <div>
                            <div style="font-weight:bold; font-size:1rem; margin-bottom:2px;">${m.titolo}</div>
                            <div style="font-size:0.8rem; color:var(--text-muted);"><i class="fa-solid fa-users"></i> ${teamName}</div>
                        </div>
                        <div style="text-align:right;">
                            <div style="font-size:0.65rem; color:#f5c53c; font-weight:800; text-transform:uppercase; background:rgba(212, 175, 55, 0.1); padding:4px 8px; border-radius:10px; border:1px solid rgba(212, 175, 55, 0.2);">
                                <i class="fa-solid fa-clock"></i> In attesa
                            </div>
                        </div>
                    </div>
                `;
            });
        }
    }
}

function openNuovaMissioneModal() {
    if (currentUserRole === 'viandante' || currentUserRole === 'fantamico') {
        alert("Le Missioni Didattiche (+5 Punti) sono riservate esclusivamente a docenti e studenti per attività di classe (Articolo 5 del Regolamento).");
        return;
    }
    const modal = document.getElementById('nuova-missione-modal');
    if(modal) {
        modal.style.display = 'block';
        renderMissioniUtente(); // Popola/Aggiorna select
    }
}

async function inviaMissione(event) {
    if(event) event.preventDefault();
    if (currentUserRole === 'viandante' || currentUserRole === 'fantamico') {
        alert("Le Missioni Didattiche (+5 Punti) sono riservate esclusivamente a docenti e studenti per attività di classe (Articolo 5 del Regolamento).");
        return;
    }
    const select = document.getElementById('missione-squadra-select');
    const input = document.getElementById('missione-titolo-input');
    
    if(!select || !input) return;
    
    if(!select.value) { alert("Seleziona la squadra scolastica che ha svolto l'attività!"); return; }
    if(!input.value.trim()) { alert("Inserisci una breve descrizione della missione svolta!"); return; }
    
    const missionData = {
        teamId: select.value,
        titolo: input.value.trim(),
        ownerEmail: currentUserEmail
    };

    try {
        await fanta_db.saveMission(missionData);
        alert("Missione inviata! Riceverai 5 punti sulla classifica missioni non appena il Game Master l'avrà verificata.");
        
        // Reset form e chiudi modale
        input.value = "";
        document.getElementById('nuova-missione-modal').style.display = 'none';
        
        await renderMissioniUtente();
    } catch (e) {
        console.error("Errore invio missione:", e);
        alert("Errore durante l'invio della missione.");
    }
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   CINEMATIC PRESENTATION SYSTEM (LIM)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
let presSlides = [];
let presCurrentIndex = 0;
let presLeaderboardRevealIndex = 0;
let presAuthorBonusIndex = 0;

window.initPresentazioniTab = async function() {
    await window.aggiornaCampiPresentazione();
};

window.selectPresOption = function(element) {
    const type = element.getAttribute('data-type');
    const cards = element.parentNode.querySelectorAll(`.pres-card[data-type="${type}"]`);
    cards.forEach(card => card.classList.remove('active'));
    element.classList.add('active');
    window.aggiornaCampiPresentazione();
};

window.togglePresOption = function(element) {
    element.classList.toggle('active');
    window.aggiornaCampiPresentazione();
};

window.aggiornaCampiPresentazione = async function() {
    const selectedCamps = Array.from(document.querySelectorAll('.pres-card[data-type="campionato"].active')).map(el => el.getAttribute('data-value'));
    
    // Aggiorna contenitore Autori
    const autoriContainer = document.getElementById('pres-autori-container');
    if (autoriContainer) {
        autoriContainer.innerHTML = '';
        
        if (selectedCamps.length > 0) {
            selectedCamps.forEach(camp => {
                const modeCfg = GAME_MODES[camp] || GAME_MODES.terze;
                const pool = modeCfg.authors || AUTHORS;
                
                // Intestazione gruppo campionato
                const header = document.createElement('div');
                header.style.gridColumn = '1 / -1';
                header.style.fontWeight = '800';
                header.style.color = 'var(--primary-color)';
                header.style.marginTop = '12px';
                header.style.marginBottom = '6px';
                header.style.fontSize = '0.9rem';
                header.style.borderBottom = '1px solid rgba(141, 160, 63, 0.25)';
                header.style.paddingBottom = '3px';
                header.textContent = (modeCfg.label || modeCfg.shortLabel || camp).toUpperCase();
                autoriContainer.appendChild(header);
                
                pool.forEach(a => {
                    const label = document.createElement('label');
                    label.className = 'checkbox-container';
                    label.style.paddingLeft = '30px';
                    label.style.marginBottom = '8px';
                    label.style.fontSize = '0.85rem';
                    
                    const input = document.createElement('input');
                    input.type = 'checkbox';
                    input.name = 'pres-autori';
                    input.value = `${camp}:${a.id}`;
                    // Spuntato se la scheda è già uscita nel campionato
                    input.checked = !!a.isSchedaRevealed;
                    
                    const span = document.createElement('span');
                    span.className = 'checkmark';
                    span.style.top = '1px';
                    span.style.height = '18px';
                    span.style.width = '18px';
                    
                    label.appendChild(input);
                    label.appendChild(document.createTextNode(a.name));
                    label.appendChild(span);
                    autoriContainer.appendChild(label);
                });
            });
        } else {
            autoriContainer.innerHTML = '<div style="color: var(--text-muted); font-size:0.85rem; padding: 5px;">Seleziona almeno un campionato per visualizzare gli autori.</div>';
        }
    }
};

window.gestisciAugurioCustom = function(val) {
    const customInput = document.getElementById('pres-augurio-custom');
    if (!customInput) return;
    if (val === 'custom') {
        customInput.style.display = 'block';
    } else {
        customInput.style.display = 'none';
    }
};

window.avviaPresentazioneLIM = async function() {
    const selectedCamps = Array.from(document.querySelectorAll('.pres-card[data-type="campionato"].active')).map(el => el.getAttribute('data-value'));
    const selectedClassifiche = Array.from(document.querySelectorAll('.pres-card[data-type="classifica"].active')).map(el => el.getAttribute('data-value'));
    const selectedTipo = document.querySelector('.pres-card[data-type="tipo"].active') ? document.querySelector('.pres-card[data-type="tipo"].active').getAttribute('data-value') : 'intermedia';
    const customGreetingSelect = document.getElementById('pres-augurio-select').value;
    
    if (selectedCamps.length === 0) {
        alert("Seleziona almeno un campionato / girone da includere nella presentazione!");
        return;
    }
    
    if (selectedClassifiche.length === 0) {
        alert("Seleziona almeno una classifica da mostrare!");
        return;
    }
    
    let augurioVal = customGreetingSelect;
    if (customGreetingSelect === 'custom') {
        augurioVal = document.getElementById('pres-augurio-custom').value.trim() || "Buon anno scolastico!";
    }
    augurioVal = augurioVal.toUpperCase();
    
    document.body.style.overflow = 'hidden';
    
    const overlay = document.getElementById('presentation-overlay');
    if (overlay) {
        overlay.style.display = 'flex';
    }
    
    const bgVideo = document.getElementById('pres-bg-video');
    const bgImage = document.getElementById('pres-bg-image');
    if (bgVideo) {
        bgVideo.src = 'Sfondi e animazioni/Video 1.mp4';
        bgVideo.style.display = 'block';
        bgVideo.play().catch(e => {
            console.log("Autoplay video bloccato, uso immagine statica:", e);
            bgVideo.style.display = 'none';
            if (bgImage) {
                bgImage.style.backgroundImage = "url('Sfondi e animazioni/sfondo 1.png')";
                bgImage.style.display = 'block';
            }
        });
    }
    
    presSlides = [];
    presCurrentIndex = 0;
    
    try {
        const presentationTypeName = selectedTipo === 'finale' ? 'FINALE' : (selectedTipo === 'semifinale' ? 'SEMIFINALE' : 'INTERMEDIA');
        
        presSlides.push({
            type: 'intro',
            subtitle: `Fantaletteratura • PRESENTAZIONE ${presentationTypeName}`.toUpperCase(),
            text: `Benvenuti alla presentazione dei risultati di oggi!<br>Scopriamo l'andamento delle classifiche.`
        });
        

        
        // Costruisci le slide per ogni campionato spuntato in sequenza
        for (const camp of selectedCamps) {
            const modeCfg = GAME_MODES[camp] || GAME_MODES.terze;
            const pool = modeCfg.authors || AUTHORS;
            const allTeamsGlobal = await window.fanta_db.getTeams(camp);
            
            // Slide di Suspense del Girone
            presSlides.push({
                type: 'suspense',
                subtitle: `GIRONE`.toUpperCase(),
                text: (modeCfg.label || modeCfg.shortLabel || camp).toUpperCase()
            });
            
            // Aggiungi gli autori selezionati per questo girone (in ordine cronologico)
            const checkedAutori = Array.from(document.querySelectorAll('input[name="pres-autori"]:checked')).map(el => el.value);
            pool.forEach(author => {
                if (checkedAutori.includes(`${camp}:${author.id}`)) {
                    const tempDiv = document.createElement('div');
                    tempDiv.innerHTML = author.schedaHTML;
                    
                    const introText = tempDiv.querySelector('.scheda-intro') ? tempDiv.querySelector('.scheda-intro').innerText : '';
                    const listItems = tempDiv.querySelectorAll('li');
                    
                    const bonuses = Array.from(listItems).map(li => {
                        const strong = li.querySelector('strong');
                        const strongText = strong ? strong.innerText : '';
                        let desc = li.innerHTML;
                        if (strong) {
                            desc = desc.replace(strong.outerHTML, '').replace(/&rarr;/g, '→').replace(/->/g, '→').trim();
                        }
                        desc = desc.replace(/^→/, '').trim();
                        
                        let type = 'neutral';
                        if (strongText.includes('+')) type = 'positive';
                        else if (strongText.includes('-')) type = 'negative';
                        
                        return { title: strongText, desc: desc, type: type };
                    });
                    
                    presSlides.push({
                        type: 'author',
                        author: author,
                        intro: introText,
                        bonuses: bonuses,
                        totalPts: (author.isPointsRevealed || checkedAutori.includes(`${camp}:${author.id}`)) ? author.points : 0
                    });
                }
            });
            
            // Calcolo punteggi per le squadre di questo girone
            const calculatedTeams = allTeamsGlobal.map(t => {
                let authPts = 0;
                t.authors.forEach(aid => {
                    let a = pool.find(x => x.id === aid);
                    if (a && (a.isPointsRevealed || checkedAutori.includes(`${camp}:${a.id}`))) {
                        authPts += a.points;
                    }
                });
                const missPts = (t.missionsCompleted || 0) * 5;
                const totPts = authPts + missPts;
                
                return {
                    id: t.id,
                    name: t.name,
                    authPoints: authPts,
                    missPoints: missPts,
                    totPoints: totPts
                };
            });
            
            // 1. Classifica Autori
            if (selectedClassifiche.includes('autori')) {
                const sorted = [...calculatedTeams].sort((a,b) => a.authPoints - b.authPoints);
                const teamsForRank = sorted.map(t => ({ id: t.id, name: t.name, points: t.authPoints }));
                const torneoName = `CLASSIFICA AUTORI - ${(modeCfg.label || modeCfg.shortLabel || camp).toUpperCase()}`;
                
                presSlides.push({
                    type: 'suspense',
                    subtitle: `ED ORA...`,
                    text: `SCOPRIAMO LA CLASSIFICA AUTORI:<br>${(modeCfg.label || modeCfg.shortLabel || camp).toUpperCase()}`
                });
                presSlides.push({
                    type: 'leaderboard-list',
                    torneoName: torneoName,
                    teams: teamsForRank
                });
                presSlides.push({
                    type: 'podium',
                    torneoName: torneoName,
                    teams: teamsForRank
                });
            }
            
            // 2. Classifica Missioni
            if (selectedClassifiche.includes('missioni')) {
                const sorted = [...calculatedTeams].sort((a,b) => a.missPoints - b.missPoints);
                const teamsForRank = sorted.map(t => ({ id: t.id, name: t.name, points: t.missPoints }));
                const torneoName = `CLASSIFICA MISSIONI - ${(modeCfg.label || modeCfg.shortLabel || camp).toUpperCase()}`;
                
                presSlides.push({
                    type: 'suspense',
                    subtitle: `ED ORA...`,
                    text: `SCOPRIAMO LA CLASSIFICA MISSIONI:<br>${(modeCfg.label || modeCfg.shortLabel || camp).toUpperCase()}`
                });
                presSlides.push({
                    type: 'leaderboard-list',
                    torneoName: torneoName,
                    teams: teamsForRank
                });
                presSlides.push({
                    type: 'podium',
                    torneoName: torneoName,
                    teams: teamsForRank
                });
            }
            
            // 3. Classifica Globale
            if (selectedClassifiche.includes('globale')) {
                const sorted = [...calculatedTeams].sort((a,b) => a.totPoints - b.totPoints);
                const teamsForRank = sorted.map(t => ({ id: t.id, name: t.name, points: t.totPoints }));
                const torneoName = `CLASSIFICA GLOBALE - ${(modeCfg.label || modeCfg.shortLabel || camp).toUpperCase()}`;
                
                presSlides.push({
                    type: 'suspense',
                    subtitle: `ED ORA...`,
                    text: `SCOPRIAMO LA CLASSIFICA GLOBALE:<br>${(modeCfg.label || modeCfg.shortLabel || camp).toUpperCase()}`
                });
                presSlides.push({
                    type: 'leaderboard-list',
                    torneoName: torneoName,
                    teams: teamsForRank
                });
                presSlides.push({
                    type: 'podium',
                    torneoName: torneoName,
                    teams: teamsForRank
                });
            }
        }
        
        presSlides.push({
            type: 'outro',
            text: augurioVal
        });
        
        window.renderPresentationSlide();
        
        document.addEventListener('keydown', window.presKeydownHandler);
        overlay.addEventListener('click', window.presClickHandler);
        
    } catch (e) {
        console.error("Errore nell'avvio della presentazione:", e);
        alert("Errore durante l'elaborazione dei dati per la presentazione.");
        window.chiudiPresentazioneLIM();
    }
};

window.renderPresentationSlide = function() {
    const container = document.getElementById('pres-content');
    const slideNum = document.getElementById('pres-slide-num');
    if (!container || !slideNum) return;
    
    const slide = presSlides[presCurrentIndex];
    if (!slide) return;
    
    slideNum.innerText = `SLIDE ${presCurrentIndex + 1}/${presSlides.length}`;
    container.innerHTML = '';
    
    if (slide.type === 'intro' || slide.type === 'rules' || slide.type === 'premi' || slide.type === 'suspense') {
        container.innerHTML = `
            <div class="pres-slide-subtitle">${slide.subtitle}</div>
            <div class="pres-slide-text">${slide.text}</div>
        `;
    } else if (slide.type === 'author') {
        presAuthorBonusIndex = 0;
        
        const bonusesHtml = slide.bonuses.map((b, idx) => `
            <div class="pres-bonus-item ${b.type}" id="pres-bonus-${idx}" style="display: none;">
                <strong>${b.title}</strong>
                <span>${b.desc}</span>
            </div>
        `).join('');
        
        container.innerHTML = `
            <div class="pres-slide-author">
                <div class="pres-author-sticky-header">
                    <img src="${slide.author.image}" class="pres-author-avatar" onerror="this.src='avatar_autori/default.png'">
                    <div class="pres-author-header-info">
                        <div class="pres-author-name">${slide.author.name}</div>
                        <div class="pres-author-role">${slide.author.role || ''}</div>
                    </div>
                    <div class="pres-author-points-badge" id="pres-author-pts-badge" style="visibility: hidden;">
                        ${slide.totalPts} PUNTI
                    </div>
                </div>
                <div class="pres-author-body">
                    <div class="pres-author-intro">${slide.intro}</div>
                    <div style="display:flex; flex-direction:column; gap:10px;">
                        ${bonusesHtml}
                    </div>
                </div>
            </div>
        `;
    } else if (slide.type === 'leaderboard-list') {
        const teams = slide.teams || [];
        const listTeams = teams.slice(0, Math.max(0, teams.length - 3));
        presLeaderboardRevealIndex = 0;
        
        if (listTeams.length === 0) {
            setTimeout(() => window.avanzaPresentazione(), 50);
            return;
        }
        
        const rowsHtml = listTeams.map((t, idx) => {
            const rank = teams.length - idx;
            return `
                <div class="pres-leaderboard-row" id="pres-row-${idx}" style="display: none;">
                    <div class="pres-row-left">
                        <span class="pres-row-rank">#${rank}</span>
                        <span class="pres-row-name">${t.name}</span>
                    </div>
                    <span class="pres-row-points">${t.points} PT</span>
                </div>
            `;
        }).join('');
        
        container.innerHTML = `
            <div class="pres-slide-subtitle">CLASSIFICA: ${slide.torneoName}</div>
            <h2 style="font-family: var(--font-heading); font-size: 2.2rem; margin-bottom: 20px; text-shadow: 0 2px 4px rgba(0,0,0,0.8); text-transform: uppercase;">Dalle retrovie verso il podio...</h2>
            <div class="pres-leaderboard-list">
                ${rowsHtml}
            </div>
        `;
    } else if (slide.type === 'podium') {
        presLeaderboardRevealIndex = 0;
        
        const teams = slide.teams || [];
        const len = teams.length;
        const p3 = len >= 3 ? teams[len - 3] : { name: "Non assegnato", points: 0 };
        const p2 = len >= 2 ? teams[len - 2] : { name: "Non assegnato", points: 0 };
        const p1 = len >= 1 ? teams[len - 1] : { name: "Non assegnato", points: 0 };
        
        container.innerHTML = `
            <div class="pres-slide-subtitle">🏆 IL PODIO FINALE: ${slide.torneoName} 🏆</div>
            <div class="pres-podium-container">
                <div class="pres-podium-col p2" id="podium-p2" style="visibility: hidden;">
                    <div class="pres-podium-team-name">${p2.name}</div>
                    <div class="pres-podium-step">
                        <div class="pres-podium-num">2</div>
                        <div class="pres-podium-pts">${p2.points} PT</div>
                    </div>
                </div>
                
                <div class="pres-podium-col p1" id="podium-p1" style="visibility: hidden;">
                    <div class="pres-podium-team-name">${p1.name}</div>
                    <div class="pres-podium-step">
                        <div class="pres-podium-num">1</div>
                        <div class="pres-podium-pts">${p1.points} PT</div>
                    </div>
                </div>
                
                <div class="pres-podium-col p3" id="podium-p3" style="visibility: hidden;">
                    <div class="pres-podium-team-name">${p3.name}</div>
                    <div class="pres-podium-step">
                        <div class="pres-podium-num">3</div>
                        <div class="pres-podium-pts">${p3.points} PT</div>
                    </div>
                </div>
            </div>
        `;
    } else if (slide.type === 'outro') {
        container.innerHTML = `
            <div class="pres-slide-subtitle">FANTALETTERATURA</div>
            <div class="pres-slide-text" style="font-size: 3.5rem; color: var(--primary-color);">${slide.text}</div>
            <button class="btn" style="width: auto; margin-top: 40px; background: var(--primary-color) !important; color:#000 !important; font-weight:800;" onclick="window.chiudiPresentazioneLIM()">Chiudi Presentazione</button>
        `;
    }
};

window.avanzaPresentazione = function() {
    const slide = presSlides[presCurrentIndex];
    if (!slide) return;
    
    if (slide.type === 'author') {
        const bonusItems = document.querySelectorAll('.pres-bonus-item');
        if (presAuthorBonusIndex < bonusItems.length) {
            const item = document.getElementById(`pres-bonus-${presAuthorBonusIndex}`);
            if (item) {
                item.style.display = 'flex';
                setTimeout(() => {
                    item.classList.add('revealed');
                    item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }, 20);
            }
            presAuthorBonusIndex++;
            return; 
        } else if (presAuthorBonusIndex === bonusItems.length) {
            const badge = document.getElementById('pres-author-pts-badge');
            if (badge) {
                badge.style.visibility = 'visible';
                badge.style.animation = 'pulseGlow 1.5s infinite';
            }
            presAuthorBonusIndex++;
            return;
        }
    }
    
    if (slide.type === 'leaderboard-list') {
        const teams = slide.teams || [];
        const listTeamsCount = Math.max(0, teams.length - 3);
        if (presLeaderboardRevealIndex < listTeamsCount) {
            const row = document.getElementById(`pres-row-${presLeaderboardRevealIndex}`);
            if (row) {
                row.style.display = 'flex';
                setTimeout(() => row.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
            }
            presLeaderboardRevealIndex++;
            return; 
        }
    }
    
    if (slide.type === 'podium') {
        if (presLeaderboardRevealIndex === 0) {
            const p3Col = document.getElementById('podium-p3');
            if (p3Col) p3Col.style.visibility = 'visible';
            presLeaderboardRevealIndex++;
            return;
        } else if (presLeaderboardRevealIndex === 1) {
            const p2Col = document.getElementById('podium-p2');
            if (p2Col) p2Col.style.visibility = 'visible';
            presLeaderboardRevealIndex++;
            return;
        } else if (presLeaderboardRevealIndex === 2) {
            const p1Col = document.getElementById('podium-p1');
            if (p1Col) p1Col.style.visibility = 'visible';
            
            if (typeof confetti === 'function') {
                confetti({
                    particleCount: 150,
                    spread: 80,
                    origin: { y: 0.6 }
                });
            }
            presLeaderboardRevealIndex++;
            return;
        }
    }
    
    if (presCurrentIndex < presSlides.length - 1) {
        presCurrentIndex++;
        window.renderPresentationSlide();
    } else {
        window.chiudiPresentazioneLIM();
    }
};

window.chiudiPresentazioneLIM = function() {
    document.body.style.overflow = '';
    
    const overlay = document.getElementById('presentation-overlay');
    if (overlay) {
        overlay.style.display = 'none';
    }
    
    const bgVideo = document.getElementById('pres-bg-video');
    if (bgVideo) {
        bgVideo.pause();
        bgVideo.src = '';
    }
    
    document.removeEventListener('keydown', window.presKeydownHandler);
    if (overlay) {
        overlay.removeEventListener('click', window.presClickHandler);
    }
};

window.indietroPresentazione = function() {
    const slide = presSlides[presCurrentIndex];
    if (!slide) return;
    
    if (slide.type === 'author' && presAuthorBonusIndex > 0) {
        presAuthorBonusIndex = 0;
        window.renderPresentationSlide();
        return;
    }
    
    if ((slide.type === 'leaderboard-list' || slide.type === 'podium') && presLeaderboardRevealIndex > 0) {
        presLeaderboardRevealIndex = 0;
        window.renderPresentationSlide();
        return;
    }
    
    if (presCurrentIndex > 0) {
        presCurrentIndex--;
        window.renderPresentationSlide();
    }
};

window.presKeydownHandler = function(e) {
    if (e.code === 'Space' || e.code === 'ArrowRight') {
        e.preventDefault();
        window.avanzaPresentazione();
    } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        window.indietroPresentazione();
    } else if (e.code === 'Escape') {
        window.chiudiPresentazioneLIM();
    }
};

window.presClickHandler = function(e) {
    if (e.target.closest('.pres-close-btn') || e.target.closest('button')) return;
    window.avanzaPresentazione();
};


/* =========================================
   LOCANDINE TAB
   ========================================= */

(function() {
    let _currentPoster = 'inizio';  // poster attualmente selezionato
    let _posterImage = null;        // HTMLImageElement caricato
    let _posterLoading = false;

    const POSTER_PATHS = {
        inizio:     'assets/locandine/locandina_inizio.jpg',
        semifinali: 'assets/locandine/locandina_semifinali.jpg',
        finali:     'assets/locandine/locandina_finali.jpg'
    };

    // Apre l'overlay Locandine
    window.apriLocandine = function() {
        const overlay = document.getElementById('admin-view-locandine');
        if (!overlay) return;
        overlay.style.display = 'flex';
        document.body.style.overflow = 'hidden';
        // Carica anteprima iniziale
        _currentPoster = 'inizio';
        _caricaImmagineEDisegna();
    };

    window.chiudiLocandine = function() {
        const overlay = document.getElementById('admin-view-locandine');
        if (overlay) overlay.style.display = 'none';
        document.body.style.overflow = '';
    };

    // Selezione della locandina (click sulle type cards)
    window.selezionaLocandina = function(el) {
        document.querySelectorAll('.locandine-type-card').forEach(c => c.classList.remove('active'));
        el.classList.add('active');
        _currentPoster = el.getAttribute('data-poster');
        _posterImage = null;
        _caricaImmagineEDisegna();
    };

    // Chiamata ad ogni modifica nei campi testo
    window.aggiornaAnteprimaLocandina = function() {
        if (_posterImage) {
            _disegna(_posterImage);
        }
    };

    // Carica l'immagine e poi disegna
    function _caricaImmagineEDisegna() {
        if (_posterLoading) return;
        _posterLoading = true;
        const canvas = document.getElementById('locandina-canvas');
        const ctx = canvas.getContext('2d');
        // Mostra placeholder loading
        canvas.width = 400; canvas.height = 566;
        ctx.fillStyle = '#1a1f10';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.font = '18px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Caricamento...', canvas.width / 2, canvas.height / 2);

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function() {
            _posterImage = img;
            _posterLoading = false;
            _disegna(img);
        };
        img.onerror = function() {
            _posterLoading = false;
            console.error('Errore caricamento immagine locandina:', POSTER_PATHS[_currentPoster]);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#1a1f10';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#e63946';
            ctx.font = '14px Outfit, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Immagine non trovata', canvas.width / 2, canvas.height / 2);
        };
        img.src = POSTER_PATHS[_currentPoster] + '?v=' + Date.now();
    }

    // Disegna sul canvas: immagine + eventuale barra bianca con testo
    function _disegna(img) {
        const canvas = document.getElementById('locandina-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        // 2. Raccogli i testi dai campi
        const dataVal   = (document.getElementById('locandina-data')   || {}).value  || '';
        const luogoVal  = (document.getElementById('locandina-luogo')  || {}).value  || '';
        const orarioVal = (document.getElementById('locandina-orario') || {}).value  || '';
        const noteVal   = (document.getElementById('locandina-note')   || {}).value  || '';

        const parti = [dataVal, luogoVal, orarioVal, noteVal].filter(s => s.trim() !== '');
        
        let barHeight = 0;
        if (parti.length > 0) {
            barHeight = _calcolaAltezzaBarra(ctx, parti, img.naturalWidth);
        }

        // Dimensioni del canvas = proporzioni originali dell'immagine + eventuale barra sotto
        canvas.width  = img.naturalWidth;
        canvas.height = img.naturalHeight + barHeight;

        // 1. Disegna la locandina (usando l'altezza originaria dell'immagine)
        ctx.drawImage(img, 0, 0, canvas.width, img.naturalHeight);

        if (parti.length === 0) return; // nessun testo, fine.

        // 4. Disegna la barra bianca SOTTO la locandina
        const barY = img.naturalHeight;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, barY, canvas.width, barHeight);

        // 5. Scrivi il testo in maiuscolo, centrato, bold, colore scuro
        const fontSize = Math.round(canvas.width * 0.042); // ~42px su 1000px wide
        ctx.fillStyle = '#1a1a1a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const lineH = fontSize * 1.55;
        const totalTextH = parti.length * lineH;
        const startY = barY + (barHeight - totalTextH) / 2 + lineH / 2;

        parti.forEach((riga, i) => {
            ctx.font = `800 ${fontSize}px 'Outfit', 'Arial Black', sans-serif`;
            ctx.fillText(riga.toUpperCase(), canvas.width / 2, startY + i * lineH);
        });
    }

    // Calcola altezza minima per la barra bianca
    function _calcolaAltezzaBarra(ctx, parti, canvasWidth) {
        const fontSize = Math.round(canvasWidth * 0.042);
        ctx.font = `800 ${fontSize}px 'Outfit', 'Arial Black', sans-serif`;
        const lineH  = fontSize * 1.55;
        const padding = fontSize * 1.2;
        return Math.round(parti.length * lineH + padding * 2);
    }

    // Scarica la locandina come JPEG
    window.scaricaLocandina = function() {
        const canvas = document.getElementById('locandina-canvas');
        if (!canvas) return;
        if (!_posterImage) {
            alert('Attendi il caricamento della locandina.');
            return;
        }
        // Ridisegna ad alta qualità prima del download
        _disegna(_posterImage);

        const link = document.createElement('a');
        link.download = `locandina_${_currentPoster}.jpg`;
        link.href = canvas.toDataURL('image/jpeg', 0.95);
        link.click();
    };

})(); // fine IIFE Locandine
(function() {
    let _attestatoImage = null;
    let _logoProfImage = null;
    let _logoFantaImage = null;

    window.apriAttestati = function() {
        const overlay = document.getElementById('admin-view-attestati');
        if (overlay) {
            overlay.style.display = 'flex';
            setTimeout(() => overlay.classList.add('active'), 10);
        }

        if (!_attestatoImage) {
            _attestatoImage = new Image();
            _attestatoImage.crossOrigin = "anonymous";
            // Usa il nuovo sfondo caricato dall'utente con cache-buster
            _attestatoImage.src = 'assets/locandine/attestato_nuovo_bg.jpg?v=final';
            _attestatoImage.onload = () => _disegnaAttestato();
            _attestatoImage.onerror = () => {
                console.warn("Nessuno sfondo attestato trovato.");
                _disegnaAttestato();
            };
        }

        if (!_logoProfImage) {
            _logoProfImage = new Image();
            _logoProfImage.crossOrigin = "anonymous";
            _logoProfImage.src = 'assets/prof_memmo.png';
            _logoProfImage.onload = () => _disegnaAttestato();
        }

        if (_attestatoImage && _logoProfImage) {
            _disegnaAttestato();
        }
    };

    window.chiudiAttestati = function() {
        const overlay = document.getElementById('admin-view-attestati');
        if (overlay) overlay.style.display = 'none';
        document.body.style.overflow = '';
    };

    window.aggiornaAnteprimaAttestato = function() {
        _disegnaAttestato();
    };

    function _disegnaAttestato() {
        const canvas = document.getElementById('attestato-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        // A4 Orizzontale a 150 DPI → 1754 × 1240 px
        const W = 1754;
        const H = 1240;
        canvas.width  = W;
        canvas.height = H;

        // ── Sfondo Nuovo ──────────────────────────────────────────────────
        if (_attestatoImage && _attestatoImage.complete && _attestatoImage.naturalHeight !== 0) {
            ctx.save();
            ctx.drawImage(_attestatoImage, 0, 0, W, H);
            ctx.restore();
        } else {
            // Fallback
            ctx.fillStyle = '#f5f5f0';
            ctx.fillRect(0, 0, W, H);
            ctx.strokeStyle = '#1a3a6e';
            ctx.lineWidth = 14;
            ctx.strokeRect(30, 30, W - 60, H - 60);
        }

        const nome           = (document.getElementById('attestato-nome')           || {}).value || '';
        const campionato     = (document.getElementById('attestato-campionato')     || {}).value || '';
        const anno           = (document.getElementById('attestato-anno')           || {}).value || '';
        const classificazione = (document.getElementById('attestato-classificazione') || {}).value || '';

        // Il testo inizia sotto il sottotitolo "La sfida dei capolavori" nell'immagine caricata
        const titleY = 670; 

        // ── Titolo ───────────────────────────────────────────────────
        ctx.fillStyle    = '#1a3a6e'; // Blu scuro
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'middle';
        ctx.font         = 'bold 36px Arial';
        ctx.fillText('ATTESTATO DI MERITO', W / 2, titleY);

        // ── "Si attesta che" ─────────────────────────────────────────
        ctx.fillStyle = '#1e1e1e';
        ctx.font = '24px Arial';
        ctx.fillText('Si attesta che', W / 2, titleY + 35);

        // ── Nome ─────────────────────────────────────────────────────
        ctx.fillStyle    = '#1a3a6e'; // Blu Navy
        ctx.font         = 'bold 56px Arial';
        
        const nomeY = titleY + 90;
        if (nome) {
            ctx.fillText(nome.toUpperCase(), W / 2, nomeY);
        } else {
            ctx.beginPath();
            ctx.moveTo(W / 2 - 250, nomeY + 20);
            ctx.lineTo(W / 2 + 250, nomeY + 20);
            ctx.lineWidth   = 2;
            ctx.strokeStyle = 'rgba(26,58,110,0.4)';
            ctx.stroke();
        }

        // ── Linea separatrice ────────────────────────────────────────
        const sep1Y = nomeY + 40;
        ctx.save();
        ctx.strokeStyle = 'rgba(26, 58, 110, 0.3)';
        ctx.lineWidth   = 1.5;
        ctx.beginPath();
        ctx.moveTo(W/2 - 300, sep1Y);
        ctx.lineTo(W/2 + 300, sep1Y);
        ctx.stroke();
        ctx.restore();

        // ── Classificazione / Partecipazione ─────────────────────────
        ctx.fillStyle = '#1e1e1e';
        ctx.font      = '24px Arial';
        const partY   = sep1Y + 35;

        if (classificazione) {
            ctx.fillText('si classifica come', W / 2, partY);

            ctx.fillStyle = '#1a3a6e'; 
            ctx.font      = 'bold 44px Arial';
            ctx.fillText(classificazione.toUpperCase(), W / 2, partY + 45);

            ctx.fillStyle = '#1e1e1e';
            ctx.font      = '24px Arial';
            if (campionato) {
                ctx.fillText('nel campionato: ' + campionato, W / 2, partY + 85);
            }
        } else {
            ctx.fillText('ha partecipato con successo a', W / 2, partY);

            ctx.fillStyle = '#1a3a6e';
            ctx.font      = 'bold 40px Arial';
            if (campionato) {
                ctx.fillText(campionato, W / 2, partY + 45);
            } else {
                ctx.beginPath();
                ctx.moveTo(W / 2 - 200, partY + 65);
                ctx.lineTo(W / 2 + 200, partY + 65);
                ctx.lineWidth   = 2;
                ctx.strokeStyle = 'rgba(26,58,110,0.4)';
                ctx.stroke();
            }
        }

        // ── Anno Scolastico ──────────────────────────────────────────
        const annoOffsetY = classificazione ? 125 : 100;
        const annoY       = partY + annoOffsetY;
        ctx.fillStyle = '#1e1e1e';
        ctx.font      = '22px Arial';
        if (anno) {
            ctx.fillText('Anno Scolastico ' + anno, W / 2, annoY);
        } else {
            ctx.fillText('Anno Scolastico ___________', W / 2, annoY);
        }

        // ── Logo Prof (in basso al centro) ─────────────
        if (_logoProfImage && _logoProfImage.complete && _logoProfImage.naturalHeight !== 0) {
            const logoW = 180;
            const logoH = (_logoProfImage.naturalHeight / _logoProfImage.naturalWidth) * logoW;
            const logoX = W / 2 - logoW / 2;
            const logoY = H - logoH - 60; // Ripristinato a 60px dal bordo

            ctx.save();
            ctx.globalAlpha = 1.0;
            ctx.drawImage(_logoProfImage, logoX, logoY, logoW, logoH);
            ctx.restore();
        }
    }


    window.scaricaAttestato = function() {
        const canvas = document.getElementById('attestato-canvas');
        if (!canvas) return;
        const link = document.createElement('a');
        const nome = (document.getElementById('attestato-nome') || {}).value || 'vuoto';
        link.download = `attestato_${nome.replace(/\s+/g, '_').toLowerCase()}.jpg`;
        link.href = canvas.toDataURL('image/jpeg', 0.95);
        link.click();
    };

    // --- GIOCO: CANTAMI O DIVA ---
    window.cantamiTimerInterval = null;
    window.cantamiCurrentTeamId = null;

    window.avviaCantamiDiva = async function() {
        const modal = document.getElementById('modal-cantami-diva');
        if(!modal) return;
        
        let allTeams = await window.getAllTeams();
        if(window.currentUserEmail !== 'prof.memmo@gmail.com') {
            const cleanEmailLower = (window.currentUserEmail || '').toLowerCase().trim();
            let collabTeams = [];
            try {
                if (window.fanta_db && typeof window.fanta_db.getCollaboratedTeams === 'function') {
                    collabTeams = await window.fanta_db.getCollaboratedTeams(cleanEmailLower);
                }
            } catch(e) {}
            const collabKeySet = new Set(collabTeams.map(t => t.docId || t.id));
            allTeams = allTeams.filter(t =>
                (t.ownerEmail || '').toLowerCase().trim() === cleanEmailLower ||
                (Array.isArray(t.collaboratori) && t.collaboratori.map(c => String(c || '').toLowerCase().trim()).includes(cleanEmailLower)) ||
                collabKeySet.has(t.docId || t.id)
            );
        }
        
        const select = document.getElementById('diva-team-select');
        select.innerHTML = allTeams.map(t => `<option value="${t.id}">${t.name} (${t.classe || ''})</option>`).join('');
        
        document.getElementById('diva-game-area').style.display = 'none';
        modal.style.display = 'flex';
    };

    window.estraiCantamiDiva = async function() {
        const teamId = document.getElementById('diva-team-select').value;
        if(!teamId) return alert('Seleziona una squadra.');
        
        const allTeams = await window.getAllTeams();
        const team = allTeams.find(t => t.id === teamId);
        if(!team || !team.authors || team.authors.length === 0) return alert('Questa squadra non ha autori!');
        
        const randAid = team.authors[Math.floor(Math.random() * team.authors.length)];
        const modeInfo = GAME_MODES[team.mode || 'terze'];
        const pool = (modeInfo && modeInfo.authors) ? modeInfo.authors : window.AUTHORS;
        const author = pool.find(a => a.id === randAid) || window.AUTHORS.find(a => a.id === randAid);
        
        if(!author) return alert('Errore recupero autore.');
        
        window.cantamiCurrentTeamId = teamId;
        document.getElementById('diva-author-img').src = author.image;
        document.getElementById('diva-author-name').textContent = author.name;
        document.getElementById('diva-timer').textContent = '30';
        document.getElementById('diva-timer').style.color = 'var(--accent-gold)';
        document.getElementById('diva-game-area').style.display = 'block';
        
        if(window.cantamiTimerInterval) clearInterval(window.cantamiTimerInterval);
        
        let timeLeft = 30;
        window.cantamiTimerInterval = setInterval(() => {
            timeLeft--;
            const timerEl = document.getElementById('diva-timer');
            timerEl.textContent = timeLeft;
            if(timeLeft <= 10) timerEl.style.color = 'var(--danger-color)';
            if(timeLeft <= 0) {
                clearInterval(window.cantamiTimerInterval);
                timerEl.textContent = 'Tempo Scaduto!';
            }
        }, 1000);
    };

    window.terminaCantamiDiva = async function(assegnaPunti) {
        if(window.cantamiTimerInterval) clearInterval(window.cantamiTimerInterval);
        if(assegnaPunti && window.cantamiCurrentTeamId) {
            try {
                const teamDocRef = window.db.collection('fanta_teams').doc(window.cantamiCurrentTeamId);
                const teamDoc = await teamDocRef.get();
                if(teamDoc.exists) {
                    await window.db.collection('fanta_missions').add({
                        teamId: window.cantamiCurrentTeamId,
                        teamName: teamDoc.data().name,
                        title: 'Vittoria in Cantami o Diva (LIM)',
                        description: 'Punti assegnati durante la sfida Cantami o Diva alla LIM',
                        status: 'approved',
                        points: 5,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                    await teamDocRef.update({
                        points: (teamDoc.data().points || 0) + 5
                    });
                    alert('Punti assegnati con successo!');
                }
            } catch(e) {
                console.error(e);
                alert('Errore assegnazione punti.');
            }
        }
        document.getElementById('modal-cantami-diva').style.display = 'none';
    };
})();

// --- COMPOSIZIONE SQUADRE CLASSE DOCENTE ---
window.cachedDocenteClasses = [];
window.currentComposizioneClass = null;

window.loadDocenteClassiComposizione = async function() {
    const select = document.getElementById('docente-composizione-class-select');
    if (!select) return;

    select.innerHTML = '<option value="">Caricamento classi...</option>';

    try {
        let user = window.auth ? window.auth.currentUser : null;
        if (!user && window.auth && typeof window.auth.onAuthStateChanged === 'function') {
            user = await new Promise(resolve => {
                const unsub = window.auth.onAuthStateChanged(u => {
                    unsub();
                    resolve(u);
                });
                setTimeout(() => resolve(null), 1500);
            });
        }
        if (!user) return;

        const uid = user.uid;
        const email = (user.email || '').toLowerCase();
        const isSuperAdmin = (email === 'prof.memmo@gmail.com' || window.currentUserRole === 'admin');

        let queries = [];
        if (isSuperAdmin) {
            queries = [
                window.db.collection('hub_classes').get().catch(() => ({ docs: [] })),
                window.db.collection('classes').get().catch(() => ({ docs: [] }))
            ];
        } else {
            queries = [
                // Nuove classi unificate Hub
                window.db.collection('hub_classes').where('teacherId', '==', uid).get().catch(() => ({ docs: [] })),
                window.db.collection('hub_classes').where('teacherEmail', '==', email).get().catch(() => ({ docs: [] })),
                window.db.collection('hub_classes').where('teacherIds', 'array-contains', uid).get().catch(() => ({ docs: [] })),
                window.db.collection('hub_classes').where('collaboratori', 'array-contains', email).get().catch(() => ({ docs: [] })),
                // Classi storiche/legacy
                window.db.collection('classes').where('teacherId', '==', uid).get().catch(() => ({ docs: [] })),
                window.db.collection('classes').where('teacherEmail', '==', email).get().catch(() => ({ docs: [] })),
                window.db.collection('classes').where('teacherIds', 'array-contains', uid).get().catch(() => ({ docs: [] })),
                window.db.collection('classes').where('collaboratori', 'array-contains', email).get().catch(() => ({ docs: [] }))
            ];
        }

        const results = await Promise.all(queries);
        const classMap = new Map();
        results.forEach(snap => {
            if (snap && snap.docs) {
                snap.docs.forEach(doc => {
                    classMap.set(doc.id, { id: doc.id, ...doc.data() });
                });
            }
        });

        window.cachedDocenteClasses = Array.from(classMap.values());

        if (window.cachedDocenteClasses.length === 0) {
            select.innerHTML = '<option value="">Nessuna classe trovata</option>';
            const teamsList = document.getElementById('docente-class-teams-list');
            if (teamsList) {
                teamsList.innerHTML = `
                    <div class="glass" style="padding: 25px; text-align: center; grid-column: 1 / -1; color: var(--text-muted);">
                        <p style="margin-bottom: 10px;">Non hai ancora creato o associato alcuna classe.</p>
                        <a href="https://prof-memmo.github.io/games/profilo.html" target="_blank" class="btn btn-secondary" style="font-size:0.82rem; padding: 6px 14px; display:inline-flex; align-items:center; gap:6px;">
                            <i class="fa-solid fa-chalkboard-user"></i> Crea una classe nell'Hub
                        </a>
                    </div>
                `;
            }
            document.getElementById('docente-class-pool-container').style.display = 'none';
            document.getElementById('docente-create-team-box').style.display = 'none';
            return;
        }

        select.innerHTML = window.cachedDocenteClasses.map(c => `
            <option value="${c.id}">${c.name || 'Classe senza nome'} (${c.school || c.citta || 'Scuola'}) [${c.code || c.classCode || '-'}]</option>
        `).join('');

        const firstClassId = window.cachedDocenteClasses[0].id;
        window.onDocenteClassSelectChange(firstClassId);
    } catch (err) {
        console.error("Errore caricamento classi docente:", err);
        select.innerHTML = '<option value="">Errore nel caricamento</option>';
    }
};

window.onDocenteClassSelectChange = async function(classId) {
    if (!classId) return;
    const cls = window.cachedDocenteClasses.find(c => c.id === classId);
    if (!cls) return;

    window.currentComposizioneClass = cls;

    // Aggiorna Codice Classe
    const codeBadge = document.getElementById('docente-class-code-badge');
    if (codeBadge) codeBadge.textContent = cls.code || cls.classCode || '-';

    document.getElementById('docente-class-pool-container').style.display = 'block';
    document.getElementById('docente-create-team-box').style.display = 'block';

    await window.renderDocenteClassTeamsAndStudents();
};

window.renderDocenteClassTeamsAndStudents = async function() {
    const cls = window.currentComposizioneClass;
    if (!cls) return;

    const classId = cls.id;
    const classCode = (cls.code || cls.classCode || '').toUpperCase();

    // 1. Carica studenti della classe
    let students = [];
    if (Array.isArray(cls.students) && cls.students.length > 0) {
        students = cls.students;
    } else {
        // Query da hub_users per classCode
        try {
            if (classCode) {
                const snap = await window.db.collection('hub_users').where('classCode', '==', classCode).get();
                students = snap.docs.map(d => ({ uid: d.id, ...d.data() }));
            }
        } catch (_) {}
    }

    // Filtra per includere solo gli effettivi studenti ed escludere docenti, admin, prof.memmo e archiviati
    students = students.filter(s => {
        const sEmail = (s.email || '').toLowerCase();
        const sRole = (s.role || '').toLowerCase();
        const isArchived = s.status === 'archived' || !!s.archivedYear;
        return !isArchived && sEmail !== 'prof.memmo@gmail.com' && sRole !== 'docente' && sRole !== 'teacher' && sRole !== 'admin' && (sRole === 'studente' || !sRole);
    });

    // 2. Carica squadre della classe da fanta_teams (escludendo archiviate)
    let classTeams = [];
    try {
        const queryByClassId = await window.db.collection('fanta_teams').where('classId', '==', classId).get();
        queryByClassId.forEach(d => {
            const data = d.data();
            if (data.status !== 'archived' && !data.archivedYear) {
                classTeams.push({ docId: d.id, id: data.id || d.id, ...data });
            }
        });

        if (classCode) {
            const queryByCode = await window.db.collection('fanta_teams').where('classCode', '==', classCode).get();
            queryByCode.forEach(d => {
                const data = d.data();
                if (data.status !== 'archived' && !data.archivedYear && !classTeams.some(t => t.docId === d.id)) {
                    classTeams.push({ docId: d.id, id: data.id || d.id, ...data });
                }
            });
        }
    } catch (err) {
        console.error("Errore fetch squadre classe:", err);
    }

    // Mappa degli studenti già assegnati a una squadra
    // Mappa degli studenti già assegnati a una squadra
    const assignedMap = new Map(); // studentUid -> teamName
    classTeams.forEach(t => {
        if (Array.isArray(t.members)) {
            t.members.forEach(m => {
                const uid = typeof m === 'object' ? (m.studentId || m.uid || m.id) : m;
                if (uid) assignedMap.set(uid, t.name || 'Squadra');
            });
        }
    });

    // Salva in cache per la modale di assegnazione rapida
    window._currentClassStudentsCache = students;
    window._currentAssignedMapCache = assignedMap;

    // 3. Render Pool Studenti
    const countEl = document.getElementById('docente-class-student-count');
    if (countEl) countEl.textContent = students.length;

    const badgesContainer = document.getElementById('docente-class-students-badges');
    if (badgesContainer) {
        if (students.length === 0) {
            badgesContainer.innerHTML = `
                <div style="font-size:0.82rem; color:var(--text-muted); padding:4px 0;">
                    Nessuno studente iscritto con il codice <b>${classCode}</b>. Fai registrare i tuoi studenti o condividi il codice classe!
                </div>
            `;
        } else {
            badgesContainer.innerHTML = students.map(s => {
                const sUid = s.studentId || s.uid || s.id;
                const sName = s.name || s.displayName || s.nickname || s.email || 'Studente';
                const assignedTeam = assignedMap.get(sUid);
                const avatar = s.avatar ? (s.avatar.includes('/') ? s.avatar : `assets/avatars/${s.avatar}`) : 'assets/avatars/6.png';

                if (assignedTeam) {
                    return `
                        <div style="display:inline-flex; align-items:center; gap:6px; background:rgba(34,197,94,0.12); border:1px solid rgba(34,197,94,0.3); border-radius:20px; padding:3px 10px; font-size:0.8rem; color:#86efac;">
                            <img src="${avatar}" style="width:20px; height:20px; border-radius:50%; object-fit:cover;">
                            <span>${sName}</span>
                            <span style="font-size:0.7rem; color:#4ade80; background:rgba(0,0,0,0.3); padding:1px 6px; border-radius:10px;">${assignedTeam}</span>
                        </div>
                    `;
                } else {
                    return `
                        <div style="display:inline-flex; align-items:center; gap:6px; background:rgba(234,179,8,0.12); border:1px solid rgba(234,179,8,0.3); border-radius:20px; padding:3px 10px; font-size:0.8rem; color:#fde047;">
                            <img src="${avatar}" style="width:20px; height:20px; border-radius:50%; object-fit:cover;">
                            <span>${sName}</span>
                            <span style="font-size:0.7rem; color:#eab308; background:rgba(0,0,0,0.3); padding:1px 6px; border-radius:10px;">Libero</span>
                        </div>
                    `;
                }
            }).join('');
        }
    }

    // 4. Render Lista Squadre
    const teamsList = document.getElementById('docente-class-teams-list');
    if (!teamsList) return;

    if (classTeams.length === 0) {
        teamsList.innerHTML = `
            <div class="glass" style="padding: 30px 20px; text-align: center; grid-column: 1 / -1; color: var(--text-muted);">
                <i class="fa-solid fa-shield-halved" style="font-size:2rem; color:var(--accent-gold); margin-bottom:10px; display:block;"></i>
                <h4 style="margin:0 0 6px 0; color:#fff;">Nessuna squadra creata per questa classe</h4>
                <p style="font-size:0.85rem; margin:0;">Utilizza il modulo in alto per creare la prima squadra e iniziare a distribuire gli studenti!</p>
            </div>
        `;
        return;
    }

    // Lista studenti non ancora assegnati
    const unassignedStudents = students.filter(s => !assignedMap.has(s.studentId || s.uid || s.id));

    teamsList.innerHTML = classTeams.map(team => {
        const teamDocId = team.docId || team.id;
        const members = Array.isArray(team.members) ? team.members : [];
        const authors = Array.isArray(team.authors) ? team.authors : [];
        const isDraftComplete = team.draftCompleted || authors.length === 5;
        const modeLabel = team.mode === 'seconde' ? '📙 Medievale' : (team.mode === 'avanzato' ? '📒 Avanzato' : '📘 Contemporanea');
        const slotsAvailable = 5 - members.length;

        return `
            <div class="glass" style="padding: 18px; border-radius: 12px; border: 1px solid rgba(212,175,55,0.2); background: rgba(0,0,0,0.35); display:flex; flex-direction:column; justify-content:space-between; gap:14px;">
                <div>
                    <!-- Header Squadra -->
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px;">
                        <div>
                            <h4 style="margin:0; font-size:1.05rem; color:#ffffff; font-family:var(--font-heading);">${team.name || 'Squadra'}</h4>
                            <div style="display:flex; gap:6px; align-items:center; margin-top:4px;">
                                <span style="font-size:0.72rem; padding:2px 8px; border-radius:10px; background:rgba(255,255,255,0.08); color:var(--accent-gold);">${modeLabel}</span>
                            </div>
                        </div>
                        <button class="btn-secondary" onclick="window.eliminaSquadraClasse('${teamDocId}', '${(team.name||'').replace(/'/g, "\\'")}')" title="Elimina Squadra" style="padding:4px 8px; border-radius:8px; color:#ef4444; border-color:rgba(239,68,68,0.4); font-size:0.75rem; cursor:pointer;">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </div>

                    <!-- Membri Studenti -->
                    <div style="margin-bottom: 12px; background:rgba(255,255,255,0.03); padding:10px; border-radius:8px; border:1px solid rgba(255,255,255,0.05);">
                        <div style="font-size:0.78rem; font-weight:700; color:var(--text-muted); margin-bottom:8px; display:flex; justify-content:space-between;">
                            <span>MEMBRI GRUPPO (${members.length}/5)</span>
                        </div>
                        <div style="display:flex; flex-direction:column; gap:6px;">
                            ${members.length === 0 ? `<div style="font-size:0.78rem; color:#94a3b8; font-style:italic;">Nessuno studente assegnato.</div>` : members.map(m => {
                                const mUid = typeof m === 'object' ? (m.studentId || m.uid || m.id) : m;
                                const mName = typeof m === 'object' ? (m.displayName || m.name || m.nickname || m.email) : (students.find(s => (s.studentId||s.uid||s.id) === mUid)?.name || 'Studente');
                                const mAvatar = typeof m === 'object' && m.avatar ? (m.avatar.includes('/') ? m.avatar : `assets/avatars/${m.avatar}`) : 'assets/avatars/6.png';
                                return `
                                    <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(0,0,0,0.3); padding:4px 8px; border-radius:6px;">
                                        <div style="display:flex; align-items:center; gap:6px; font-size:0.8rem; color:#fff;">
                                            <img src="${mAvatar}" style="width:18px; height:18px; border-radius:50%; object-fit:cover;">
                                            <span>${mName}</span>
                                        </div>
                                        <button onclick="window.rimuoviStudenteDaSquadra('${teamDocId}', '${mUid}')" title="Rimuovi dal gruppo" style="background:none; border:none; color:#94a3b8; cursor:pointer; font-size:0.75rem; padding:0 4px;">
                                            <i class="fa-solid fa-xmark"></i>
                                        </button>
                                    </div>
                                `;
                            }).join('')}
                        </div>

                        <!-- Assegnazione Multipla Rapida -->
                        ${slotsAvailable > 0 && unassignedStudents.length > 0 ? `
                            <div style="margin-top:10px; display:flex; flex-direction:column; gap:6px;">
                                <button type="button" class="btn btn-secondary" onclick="window.apriAssegnazioneMultipla('${teamDocId}', '${(team.name||'Squadra').replace(/'/g, "\\'")}', ${slotsAvailable})" style="margin:0; padding:8px 12px; font-size:0.8rem; font-weight:700; width:100% !important; border-radius:8px; background:rgba(141,160,63,0.22); border:1px solid var(--accent-gold); color:#fef08a; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                                    <i class="fa-solid fa-user-plus"></i> + Seleziona Studenti (${slotsAvailable} ${slotsAvailable === 1 ? 'posto libero' : 'posti liberi'})
                                </button>
                                <select class="input-control" onchange="if(this.value){ window.assegnaSingoloStudente('${teamDocId}', this.value); }" style="margin:0; padding:5px 8px; font-size:0.74rem; border-radius:6px; background:rgba(0,0,0,0.4); border:1px solid rgba(255,255,255,0.1); color:#aaa; width:100%; cursor:pointer;">
                                    <option value="">⚡ oppure aggiungi al volo singolo...</option>
                                    ${unassignedStudents.map(s => `<option value="${s.studentId || s.uid || s.id}">+ ${s.name || s.displayName || s.nickname || s.email}</option>`).join('')}
                                </select>
                            </div>
                        ` : (members.length >= 5 ? `
                            <div style="font-size:0.75rem; color:#86efac; margin-top:6px; font-style:italic;">
                                <i class="fa-solid fa-check"></i> Squadra al completo (5/5 membri)
                            </div>
                        ` : '')}
                    </div>

                    <!-- Stato 5 Star -->
                    <div style="background:rgba(0,0,0,0.25); padding:10px; border-radius:8px; border:1px solid rgba(255,255,255,0.05);">
                        <div style="font-size:0.78rem; font-weight:700; color:var(--text-muted); margin-bottom:6px;">
                            I 5 AUTORI DELLA SQUADRA
                        </div>
                        ${isDraftComplete ? `
                            <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:6px;">
                                ${authors.map(a => `<span style="font-size:0.72rem; background:rgba(212,175,55,0.15); color:var(--accent-gold); padding:2px 6px; border-radius:4px; border:1px solid rgba(212,175,55,0.3);">${a.name || a}</span>`).join('')}
                            </div>
                            <div style="font-size:0.75rem; color:#86efac; font-weight:700;">
                                ⭐ 5 Autori Schierati (${team.points || 0} pt)
                            </div>
                        ` : `
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                                <span style="font-size:0.75rem; color:#fbbf24;">⏳ In attesa della scelta dei 5 autori</span>
                                <button type="button" class="btn btn-secondary" onclick="window.avviaDraftDocenteLIM('${teamDocId}')" style="padding:4px 8px; font-size:0.72rem; border-radius:6px; border-color:var(--accent-gold); color:var(--accent-gold); cursor:pointer; width:auto !important;">
                                    <i class="fa-solid fa-wand-magic-sparkles"></i> Scegli Autori alla LIM
                                </button>
                            </div>
                        `}
                    </div>
                </div>
            </div>
        `;
    }).join('');
};

window.creaNuovaSquadraClasse = async function() {
    const cls = window.currentComposizioneClass;
    if (!cls) { alert("Seleziona prima una classe!"); return; }

    const nameInput = document.getElementById('new-team-name-input');
    const modeSelect = document.getElementById('new-team-mode-select');
    const teamName = nameInput ? nameInput.value.trim() : '';
    const teamMode = modeSelect ? modeSelect.value : 'terze';

    if (!teamName) {
        alert("Inserisci un nome per la squadra!");
        return;
    }

    try {
        const user = window.auth ? window.auth.currentUser : null;
        const ownerUid = user ? user.uid : '';
        const ownerEmail = user ? user.email : '';

        const generateCode = () => {
            const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
            let res = '';
            for (let i = 0; i < 4; i++) res += chars.charAt(Math.floor(Math.random() * chars.length));
            return 'FL-' + res;
        };

        const newTeamData = {
            id: 't' + Date.now(),
            name: teamName,
            classe: cls.name || 'Classe',
            classId: cls.id,
            classCode: (cls.code || cls.classCode || '').toUpperCase(),
            className: cls.name || '',
            ownerUid: ownerUid,
            ownerEmail: ownerEmail,
            mode: teamMode,
            members: [],
            authors: [],
            budgetRemaining: 20000,
            draftCompleted: false,
            points: 0,
            missionsCompleted: 0,
            joinCode: generateCode(),
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        await window.db.collection('fanta_teams').add(newTeamData);
        if (nameInput) nameInput.value = '';
        await window.renderDocenteClassTeamsAndStudents();
    } catch (err) {
        console.error("Errore creazione squadra:", err);
        alert("Errore durante la creazione della squadra.");
    }
};

window.apriAssegnazioneMultipla = function(teamDocId, teamName, maxAllowed) {
    const modal = document.getElementById('modal-assegna-multipli');
    if (!modal) return;

    const nameEl = document.getElementById('modal-assegna-team-name');
    const slotsEl = document.getElementById('modal-assegna-slots-info');
    const countEl = document.getElementById('modal-assegna-selected-count');
    const listEl = document.getElementById('modal-assegna-studenti-list');
    const teamIdInput = document.getElementById('modal-assegna-target-team-id');
    const maxInput = document.getElementById('modal-assegna-max-allowed');

    if (nameEl) nameEl.textContent = teamName;
    if (slotsEl) slotsEl.innerHTML = `<i class="fa-solid fa-chair"></i> Posti disponibili nel gruppo: <strong>${maxAllowed}</strong>`;
    if (teamIdInput) teamIdInput.value = teamDocId;
    if (maxInput) maxInput.value = maxAllowed;

    const cls = window.currentComposizioneClass;
    const students = window._currentClassStudentsCache || (cls && cls.students) || [];
    const assignedMap = window._currentAssignedMapCache || new Map();
    const unassigned = students.filter(s => !assignedMap.has(s.studentId || s.uid || s.id));

    if (unassigned.length === 0) {
        listEl.innerHTML = '<div style="color:var(--text-muted); font-size:0.85rem; text-align:center; padding:15px;">Tutti gli studenti della classe sono già stati assegnati!</div>';
        if (countEl) countEl.textContent = '0 selezionati';
        modal.style.display = 'flex';
        return;
    }

    listEl.innerHTML = unassigned.map(s => {
        const sUid = s.studentId || s.uid || s.id;
        const sName = s.displayName || s.name || s.nickname || s.email || 'Studente';
        const sAvatar = s.avatar ? (s.avatar.includes('/') ? s.avatar : `assets/avatars/${s.avatar}`) : 'assets/avatars/6.png';
        return `
            <label style="display:flex; align-items:center; justify-content:space-between; background:rgba(255,255,255,0.04); padding:8px 12px; border-radius:10px; border:1px solid rgba(255,255,255,0.08); cursor:pointer; transition:all 0.2s;" class="student-select-row">
                <div style="display:flex; align-items:center; gap:10px;">
                    <img src="${sAvatar}" style="width:24px; height:24px; border-radius:50%; object-fit:cover;">
                    <span style="font-size:0.85rem; font-weight:600; color:#fff;">${sName}</span>
                </div>
                <input type="checkbox" class="student-batch-checkbox" value="${sUid}" data-name="${sName.replace(/"/g, '&quot;')}" data-avatar="${sAvatar}" onchange="window._aggiornaConteggioMultipli(${maxAllowed})" style="width:18px; height:18px; accent-color:var(--primary-color); cursor:pointer;">
            </label>
        `;
    }).join('');

    window._aggiornaConteggioMultipli(maxAllowed);
    modal.style.display = 'flex';
};

window._aggiornaConteggioMultipli = function(maxAllowed) {
    const checkboxes = document.querySelectorAll('.student-batch-checkbox');
    const checked = document.querySelectorAll('.student-batch-checkbox:checked');
    const countEl = document.getElementById('modal-assegna-selected-count');
    const btn = document.getElementById('btn-conferma-assegna-multipli');

    const numChecked = checked.length;
    if (countEl) {
        countEl.textContent = `${numChecked}/${maxAllowed} selezionati`;
        countEl.style.color = numChecked > 0 ? 'var(--accent-gold)' : 'var(--text-muted)';
    }

    checkboxes.forEach(cb => {
        const label = cb.closest('label');
        if (!cb.checked) {
            cb.disabled = (numChecked >= maxAllowed);
            if (label) {
                label.style.opacity = (numChecked >= maxAllowed) ? '0.4' : '1';
                label.style.borderColor = 'rgba(255,255,255,0.08)';
                label.style.background = 'rgba(255,255,255,0.04)';
            }
        } else {
            cb.disabled = false;
            if (label) {
                label.style.opacity = '1';
                label.style.borderColor = 'var(--primary-color)';
                label.style.background = 'rgba(141,160,63,0.15)';
            }
        }
    });

    if (btn) {
        btn.disabled = (numChecked === 0);
        btn.innerHTML = `<i class="fa-solid fa-check"></i> Assegna ${numChecked} ${numChecked === 1 ? 'Studente' : 'Studenti'}`;
    }
};

window.confermaAssegnazioneMultipla = async function() {
    const teamDocId = document.getElementById('modal-assegna-target-team-id')?.value;
    if (!teamDocId) return;

    const checkedBoxes = Array.from(document.querySelectorAll('.student-batch-checkbox:checked'));
    if (checkedBoxes.length === 0) {
        alert("Seleziona almeno uno studente da assegnare.");
        return;
    }

    const studentsToAdd = checkedBoxes.map(cb => ({
        uid: cb.value,
        studentId: cb.value,
        name: cb.getAttribute('data-name') || 'Studente',
        avatar: cb.getAttribute('data-avatar') || '6.png'
    }));

    try {
        const btn = document.getElementById('btn-conferma-assegna-multipli');
        if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Assegnazione in corso...'; }

        await window.db.collection('fanta_teams').doc(teamDocId).update({
            members: firebase.firestore.FieldValue.arrayUnion(...studentsToAdd)
        });

        document.getElementById('modal-assegna-multipli').style.display = 'none';
        await window.renderDocenteClassTeamsAndStudents();
    } catch (err) {
        console.error("Errore assegnazione multipla:", err);
        alert("Errore durante l'assegnazione: " + err.message);
    }
};

window.assegnaSingoloStudente = async function(teamDocId, studentUid) {
    if (!studentUid) return;
    const cls = window.currentComposizioneClass;
    let studentObj = { uid: studentUid, studentId: studentUid, name: 'Studente' };

    if (cls && Array.isArray(cls.students)) {
        const s = cls.students.find(x => (x.studentId || x.uid || x.id) === studentUid);
        if (s) {
            studentObj = {
                uid: s.studentId || s.uid || s.id,
                studentId: s.studentId || s.uid || s.id,
                name: s.displayName || s.name || s.nickname || s.email || 'Studente',
                avatar: s.avatar || '6.png'
            };
        }
    } else {
        try {
            const userSnap = await window.db.collection('hub_users').doc(studentUid).get();
            if (userSnap.exists) {
                const ud = userSnap.data();
                studentObj = {
                    uid: studentUid,
                    studentId: studentUid,
                    name: ud.displayName || ud.name || ud.nickname || ud.email || 'Studente',
                    avatar: ud.avatar || '6.png'
                };
            }
        } catch (_) {}
    }

    try {
        await window.db.collection('fanta_teams').doc(teamDocId).update({
            members: firebase.firestore.FieldValue.arrayUnion(studentObj)
        });
        await window.renderDocenteClassTeamsAndStudents();
    } catch (err) {
        console.error("Errore assegnazione studente:", err);
        alert("Errore durante l'assegnazione dello studente: " + (err.message || err));
    }
};

window.onAssegnaClick = function(teamDocId) {
    const select = document.getElementById(`assign-select-${teamDocId}`);
    if (select && select.value) {
        window.assegnaSingoloStudente(teamDocId, select.value);
    }
};

window.rimuoviStudenteDaSquadra = async function(teamDocId, studentUid) {
    if (!confirm("Vuoi rimuovere questo studente dalla squadra?")) return;
    try {
        const teamDoc = await window.db.collection('fanta_teams').doc(teamDocId).get();
        if (!teamDoc.exists) return;

        const members = teamDoc.data().members || [];
        const updatedMembers = members.filter(m => {
            const uid = typeof m === 'object' ? (m.studentId || m.uid || m.id) : m;
            return uid !== studentUid;
        });

        await window.db.collection('fanta_teams').doc(teamDocId).update({ members: updatedMembers });
        await window.renderDocenteClassTeamsAndStudents();
    } catch (err) {
        console.error("Errore rimozione studente:", err);
        alert("Errore durante la rimozione dello studente.");
    }
};

window.eliminaSquadraClasse = async function(teamDocId, teamName) {
    if (!confirm(`Sei sicuro di voler eliminare la squadra "${teamName}"?`)) return;

    try {
        await window.db.collection('fanta_teams').doc(teamDocId).delete();
        await window.renderDocenteClassTeamsAndStudents();
    } catch (err) {
        console.error("Errore eliminazione squadra:", err);
        alert("Errore durante l'eliminazione della squadra.");
    }
};

window.resetTeamCreationForm = function() {
    window.draftingTeamId = null;
    window.draftingTeamMode = null;
    const nameInp = document.querySelector('#view-squadra input[placeholder="Es: I Promessi Sposi"]');
    const clsInp = document.getElementById('team-classe-input');
    if (nameInp) { nameInp.value = ""; nameInp.readOnly = false; }
    if (clsInp) { clsInp.value = ""; clsInp.readOnly = false; }

    const modeLabel = document.getElementById('team-mode-label');
    const modeGrid = document.getElementById('mode-selector-grid');
    const lockedBadge = document.getElementById('team-mode-locked-badge');
    if (modeLabel) modeLabel.style.display = 'block';
    if (modeGrid) modeGrid.style.display = 'grid';
    if (lockedBadge) lockedBadge.style.display = 'none';

    if (typeof clearDraftSelectionFromLocalStorage === 'function') {
        clearDraftSelectionFromLocalStorage();
    }
    currentTeamMode = null;
    teamSelection = { 1: null, 2: null, 3: null, 4: null, 5: null };
    const authSlots = document.getElementById('author-slots-section');
    const budgetCont = document.getElementById('budget-container');
    if (authSlots) authSlots.style.display = 'none';
    if (budgetCont) budgetCont.style.display = 'none';
    calculateBudget();
};

window.avviaDraftSquadra = async function(teamDocId) {
    try {
        const docRef = window.db.collection('fanta_teams').doc(teamDocId);
        const docSnap = await docRef.get();
        if (!docSnap.exists) { alert("Squadra non trovata."); return; }

        const teamData = docSnap.data();
        window.draftingTeamId = teamDocId;
        const mode = teamData.mode || 'terze';
        window.draftingTeamMode = mode;

        // Naviga a view-squadra
        navigateTo('view-squadra');

        // Precompila nome e classe
        const nameInput = document.querySelector('#view-squadra input[placeholder="Es: I Promessi Sposi"]');
        const classeInput = document.getElementById('team-classe-input');
        if (nameInput) {
            nameInput.value = teamData.name || '';
            nameInput.readOnly = true;
        }
        if (classeInput) {
            classeInput.value = teamData.classe || teamData.className || '';
            classeInput.readOnly = true;
        }

        // Blindatura Campionato: mostra badge informativo e nasconde i selettori cliccabili
        const modeLabel = document.getElementById('team-mode-label');
        const modeGrid = document.getElementById('mode-selector-grid');
        const lockedBadge = document.getElementById('team-mode-locked-badge');
        const lockedTitle = document.getElementById('locked-mode-title');

        if (modeLabel) modeLabel.style.display = 'none';
        if (modeGrid) modeGrid.style.display = 'none';
        if (lockedBadge) {
            lockedBadge.style.display = 'flex';
            const modeCfg = GAME_MODES[mode] || GAME_MODES.terze;
            if (lockedTitle) lockedTitle.innerHTML = `${modeCfg.emoji || '📘'} ${modeCfg.label || mode}`;
        }

        selectTeamMode(mode);

        if (Array.isArray(teamData.authors) && teamData.authors.length > 0) {
            teamSelection = { 1: null, 2: null, 3: null, 4: null, 5: null };
            teamData.authors.forEach((a, idx) => {
                if (idx < 5) teamSelection[idx + 1] = a;
            });
            updateSlotsUI();
            calculateBudget();
        } else {
            // Ripristina eventuale bozza non ancora salvata sul cloud (anti-flicker / anti-ricarica)
            if (typeof restoreDraftSelectionFromLocalStorage === 'function') {
                restoreDraftSelectionFromLocalStorage();
            }
        }
    } catch (err) {
        console.error("Errore avvio draft:", err);
    }
};

window.avviaDraftDocenteLIM = function(teamDocId) {
    window.avviaDraftSquadra(teamDocId);
};

window.switchDocenteTab = function(tabName) {
    // Nascondi tutti i contenuti
    document.querySelectorAll('.docente-tab-content').forEach(el => el.style.display = 'none');
    
    // Rimuovi classe active dai bottoni
    document.querySelectorAll('.tabs-header .admin-tab-btn').forEach(btn => {
        btn.classList.remove('active');
        btn.style.background = 'var(--bg-dark)';
        btn.style.color = 'var(--text-main)';
    });

    // Mostra il contenuto richiesto
    const targetContent = document.getElementById('tab-docente-' + tabName);
    if (targetContent) targetContent.style.display = 'block';

    // Aggiorna il bottone
    const targetBtn = document.getElementById('btn-tab-' + tabName);
    if (targetBtn) {
        targetBtn.classList.add('active');
        targetBtn.style.background = '';
        targetBtn.style.color = '';
    }
    
    if (tabName === 'composizione') {
        window.loadDocenteClassiComposizione();
    } else if (tabName === 'storico') {
        window.renderMinigamesHistory();
    } else if (tabName === 'regolamento') {
        if (window.RulesService) {
            window.RulesService.renderDocenteTab('docente-regolamento-container');
        }
    }
};

window.renderMinigamesHistory = async function() {
    const tableBodies = document.querySelectorAll('#minigames-history-table tbody, #salagiochi-history-table tbody');
    if (!tableBodies || tableBodies.length === 0) return;
    
    tableBodies.forEach(tb => {
        tb.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px;">Caricamento storico...</td></tr>';
    });
    
    try {
        const logs = window.fanta_db && window.fanta_db.getMinigameLogs ? await window.fanta_db.getMinigameLogs() : [];
        
        tableBodies.forEach(tableBody => {
            tableBody.innerHTML = '';
            
            if (!logs || logs.length === 0) {
                tableBody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:var(--text-muted); padding: 20px;">Nessuna partita registrata.</td></tr>';
                return;
            }
            
            // Ordina per data decrescente
            logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            
            logs.forEach(log => {
                const date = new Date(log.timestamp);
                const dateStr = date.toLocaleDateString('it-IT') + ' ' + date.toLocaleTimeString('it-IT', {hour: '2-digit', minute:'2-digit'});
                
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td style="font-size:0.8rem; color:var(--text-muted);">${dateStr}</td>
                    <td><strong>${log.teamName || log.teamId}</strong></td>
                    <td><span class="badge" style="background:var(--accent-gold); color:var(--bg-dark);">${log.game}</span></td>
                    <td><strong style="color:var(--primary-color)">+${log.points} pt</strong></td>
                `;
                tableBody.appendChild(tr);
            });
        });
    } catch (e) {
        tableBodies.forEach(tb => {
            tb.innerHTML = '<tr><td colspan="4" style="text-align:center; color:var(--danger-color); padding: 20px;">Errore nel caricamento.</td></tr>';
        });
    }
};

/* =========================================
   CONTROLLER SALA GIOCHI (HUB MINIGIOCHI)
========================================= */

window.renderSalaGiochiView = function() {
    const banner = document.getElementById('salagiochi-role-banner');
    const select = document.getElementById('salagiochi-author-select');
    const historySec = document.getElementById('salagiochi-history-section');
    
    const isStudentUser = (typeof currentUserRole !== 'undefined' && currentUserRole === 'studente') ||
                          (typeof currentUserEmail === 'string' && (currentUserEmail.includes('@studente.profmemmo.it') || currentUserEmail.startsWith('stud_'))) ||
                          localStorage.getItem('hub_user_role') === 'studente' ||
                          localStorage.getItem('fanta_user_role') === 'studente';
    const isDocente = !isStudentUser && (currentUserRole === 'docente' || currentUserRole === 'admin' || (!!currentUserEmail && currentUserRole !== 'fantamico' && currentUserRole !== 'viandante'));
    const hasStudentCode = localStorage.getItem('fanta_active_team_code');
    const userRole = (typeof currentUserRole !== 'undefined' ? currentUserRole : '') || localStorage.getItem('fanta_user_role') || (isStudentUser ? 'studente' : (hasStudentCode && !isDocente ? 'studente' : ''));

    // 1. Render Banner Ruolo
    if (banner) {
        if (isDocente) {
            banner.innerHTML = `
                <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px;">
                    <div>
                        <div style="display:inline-flex; align-items:center; gap:6px; font-weight:800; color:var(--accent-gold); font-size:0.95rem; margin-bottom:4px;">
                            <i class="fa-solid fa-graduation-cap"></i> Modalità Cattedra & Didattica
                        </div>
                        <p style="margin:0; font-size:0.85rem; color:#e0e0e0;">
                            Sei connesso come Docente. Puoi avviare le sfide interattive tra le squadre della classe per la proiezione su LIM.
                        </p>
                    </div>
                    <div>
                        <button type="button" class="btn" style="background:linear-gradient(135deg, #2ecc71, #27ae60); color:#000; font-weight:800; padding:9px 20px; border-radius:20px; font-size:0.88rem; border:none; box-shadow:0 4px 12px rgba(46,204,113,0.3);" onclick="window.EroiMinigames && window.EroiMinigames.openTeamSelection('mixed', document.getElementById('salagiochi-author-select')?.value || 'mixed')">
                            <i class="fa-solid fa-play"></i> Sfida a Squadre per LIM
                        </button>
                    </div>
                </div>
            `;
            if (historySec) historySec.style.display = 'block';
            if (typeof window.renderMinigamesHistory === 'function') {
                window.renderMinigamesHistory();
            }
        } else if (userRole === 'studente' || hasStudentCode) {
            banner.innerHTML = `
                <div style="display:flex; align-items:center; gap:12px;">
                    <div style="font-size:1.6rem; color:var(--accent-gold);"><i class="fa-solid fa-shield-halved"></i></div>
                    <div>
                        <div style="font-weight:800; color:var(--accent-gold); font-size:0.95rem; margin-bottom:2px;">
                            Modalità Studente
                        </div>
                        <p style="margin:0; font-size:0.85rem; color:#e0e0e0;">
                            I punti che conquisti nei minigiochi vengono assegnati alla tua squadra attiva!
                        </p>
                    </div>
                </div>
            `;
            if (historySec) historySec.style.display = 'none';
        } else {
            banner.innerHTML = `
                <div style="display:flex; align-items:center; gap:12px;">
                    <div style="font-size:1.6rem; color:var(--accent-gold);"><i class="fa-solid fa-compass"></i></div>
                    <div>
                        <div style="font-weight:800; color:var(--accent-gold); font-size:0.95rem; margin-bottom:2px;">
                            Modalità Viandante (Free Play)
                        </div>
                        <p style="margin:0; font-size:0.85rem; color:#e0e0e0;">
                            Gioca ed esplora liberamente tutti i minigiochi! Registrati o accedi con il codice squadra per salvare i tuoi record.
                        </p>
                    </div>
                </div>
            `;
            if (historySec) historySec.style.display = 'none';
        }
    }

    // 2. Popola Selettore Autori se non già popolato
    if (select && select.options.length <= 1) {
        try {
            const authorList = (typeof window.AUTHORS !== 'undefined' && Array.isArray(window.AUTHORS))
                ? window.AUTHORS
                : ((typeof AUTHORS !== 'undefined' && Array.isArray(AUTHORS)) ? AUTHORS : []);

            authorList.forEach(a => {
                if (a && a.id && a.name) {
                    const opt = document.createElement('option');
                    opt.value = a.id;
                    opt.textContent = `✍️ ${a.name}`;
                    select.appendChild(opt);
                }
            });
        } catch(e) {
            console.warn("Errore popolamento selettore autori sala giochi:", e);
        }
    }
};

window.avviaSalaGiochiGame = function(gameType) {
    const authorSelect = document.getElementById('salagiochi-author-select');
    const selectedAuthorId = authorSelect ? authorSelect.value : 'mixed';

    if (!window.EroiMinigames) {
        alert("Caricamento dei minigiochi in corso... Riprova tra un istante.");
        return;
    }

    if (gameType === 'manche') {
        window.EroiMinigames.startManche(selectedAuthorId);
    } else {
        window.EroiMinigames.startMinigame(gameType, selectedAuthorId);
    }
};

window.selectedFantaAvatar = localStorage.getItem('fanta_user_avatar') || 'https://prof-memmo.github.io/prof-memmo-gestione-siti/shared/assets/branding/prof-memmo/prof-memmo-avatar.png';
window.openEditProfileModal = async function() {
    const user = window.auth ? window.auth.currentUser : null;
    const modal = document.getElementById('edit-profile-modal');
    if (!modal) return;
    
    const nameInput = document.getElementById('edit-profile-name');
    const schoolGroup = document.getElementById('edit-profile-school-group');
    const schoolInput = document.getElementById('edit-profile-school');
    const avatarGrid = document.getElementById('fanta-edit-avatar-grid');
    
    if (nameInput) nameInput.value = user ? (user.displayName || user.email.split('@')[0]) : '';
    if (schoolInput) schoolInput.value = '';
    
    let currentAvatar = window.selectedFantaAvatar || 'https://prof-memmo.github.io/prof-memmo-gestione-siti/shared/assets/branding/prof-memmo/prof-memmo-avatar.png';

    if (user && window.db) {
        try {
            // 1. Prova prima hub_users
            if (user.uid) {
                const hubDoc = await window.db.collection('hub_users').doc(user.uid).get().catch(() => null);
                if (hubDoc && hubDoc.exists) {
                    const hData = hubDoc.data() || {};
                    const hAvatar = hData.avatar || (hData.anagrafica && hData.anagrafica.avatar);
                    const hName = hData.nome || hData.name || (hData.anagrafica && hData.anagrafica.nome);
                    const hSchool = hData.scuola || hData.school || (hData.anagrafica && hData.anagrafica.scuola);
                    if (hAvatar) currentAvatar = hAvatar;
                    if (nameInput && hName) nameInput.value = hName;
                    if (schoolInput && hSchool) schoolInput.value = hSchool;
                }
            }

            // 2. Fallback su fanta_users
            const doc = await window.db.collection('fanta_users').doc(user.email.toLowerCase()).get();
            if (doc.exists) {
                const userData = doc.data();
                const isTeacher = (userData.role === 'docente' || userData.role === 'teacher' || userData.role === 'admin' || user.email === 'prof.memmo@gmail.com');
                if (schoolGroup) schoolGroup.style.display = isTeacher ? 'block' : 'none';
                if (schoolInput && !schoolInput.value) schoolInput.value = userData.school || userData.scuola || '';
                if (nameInput && !nameInput.value && userData.name) nameInput.value = userData.name;
                if (!currentAvatar || currentAvatar === 'assets/avatars/6.png') {
                    if (userData.avatar) currentAvatar = userData.avatar;
                }
            }
        } catch (err) {
            console.warn("Errore fetch profilo:", err);
        }
    }

    window.selectedFantaAvatar = currentAvatar;

    if (avatarGrid) {
        avatarGrid.innerHTML = [6,7,8,9,10,11,12,13,14,15].map(num => `
            <div class="fanta-avatar-opt ${currentAvatar === `assets/avatars/${num}.png` ? 'active' : ''}" 
                 onclick="window.selectFantaAvatar(this, 'assets/avatars/${num}.png')"
                 style="width:48px; height:48px; border-radius:50%; border:3px solid ${currentAvatar === `assets/avatars/${num}.png` ? 'var(--accent-gold)' : 'transparent'}; cursor:pointer; overflow:hidden; transition:transform 0.2s; box-shadow:0 2px 6px rgba(0,0,0,0.3); background:#ffffff; display:flex; align-items:center; justify-content:center;">
                <img src="assets/avatars/${num}.png" alt="Avatar ${num}" style="width:100%; height:100%; object-fit:cover;">
            </div>
        `).join('');
    }
    
    modal.style.display = 'block';
};

window.selectFantaAvatar = function(el, avatarPath) {
    window.selectedFantaAvatar = avatarPath;
    document.querySelectorAll('.fanta-avatar-opt').forEach(opt => {
        opt.classList.remove('active');
        opt.style.borderColor = 'transparent';
        opt.style.transform = 'scale(1)';
    });
    if (el) {
        el.classList.add('active');
        el.style.borderColor = 'var(--accent-gold)';
        el.style.transform = 'scale(1.1)';
    }
};

window.saveProfileData = async function() {
    const user = window.auth ? window.auth.currentUser : null;
    if (!user) return;
    
    const nameInput = document.getElementById('edit-profile-name').value.trim();
    const schoolInput = document.getElementById('edit-profile-school').value.trim();
    
    if (!nameInput) {
        alert('Il nome non può essere vuoto.');
        return;
    }
    
    try {
        const chosenAvatar = window.selectedFantaAvatar || 'assets/avatars/6.png';
        const docRef = window.db.collection('fanta_users').doc(user.email.toLowerCase());
        const doc = await docRef.get();
        const userData = doc.exists ? doc.data() : {};
        
        const isTeacher = (userData.role === 'docente' || userData.role === 'teacher' || userData.role === 'admin' || user.email === 'prof.memmo@gmail.com');
        const updateData = { 
            name: nameInput,
            avatar: chosenAvatar
        };
        if (isTeacher) {
            updateData.school = schoolInput;
        }
        
        await docRef.set(updateData, { merge: true });

        // Sincronizzazione Globale sull'Hub Centrale e su Auth
        try {
            if (user.uid) {
                await window.db.collection('hub_users').doc(user.uid).set({
                    avatar: chosenAvatar,
                    'anagrafica.avatar': chosenAvatar,
                    'anagrafica.nome': nameInput
                }, { merge: true });
            }
            if (window.auth && window.auth.currentUser && window.auth.currentUser.updateProfile) {
                await window.auth.currentUser.updateProfile({ photoURL: chosenAvatar, displayName: nameInput });
            }
        } catch (eHub) {
            console.warn("Sincronizzazione Hub Profilo Fallback:", eHub);
        }

        window.selectedFantaAvatar = chosenAvatar;
        const profAvatarImg = document.getElementById('profilo-avatar-img');
        if (profAvatarImg) profAvatarImg.src = chosenAvatar;
        const headerAvatarImg = document.getElementById('header-user-avatar-img');
        if (headerAvatarImg) headerAvatarImg.src = chosenAvatar;
        
        const profDisplayName = document.getElementById('profilo-display-name');
        const fantaDdUsername = document.getElementById('fanta-dd-username');
        const headerUserName = document.getElementById('header-user-name');
        const dropdownUserTitle = document.getElementById('dropdown-user-title');

        if (profDisplayName) profDisplayName.textContent = nameInput;
        if (fantaDdUsername) fantaDdUsername.textContent = nameInput;
        if (headerUserName) headerUserName.textContent = nameInput;
        if (dropdownUserTitle) dropdownUserTitle.textContent = nameInput;

        alert('Profilo e avatar aggiornati con successo in tutto l\'ecosistema!');
        document.getElementById('edit-profile-modal').style.display = 'none';
        
    } catch (err) {
        console.error(err);
        alert('Errore durante il salvataggio: ' + err.message);
    }
};

/* =========================================
   HEADER USER DROPDOWN CONTROLLERS
========================================= */
window.toggleUserDropdown = function(e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    const dd = document.getElementById('header-user-dropdown');
    if (!dd) return;
    if (dd.classList.contains('hidden')) {
        dd.classList.remove('hidden');
    } else {
        dd.classList.add('hidden');
    }
};

window.closeUserDropdown = function() {
    const dd = document.getElementById('header-user-dropdown');
    if (dd) dd.classList.add('hidden');
};

// Chiusura automatica dropdown al click esterno
window.addEventListener('click', () => {
    window.closeUserDropdown();
    const ddOld = document.getElementById('fanta-user-dropdown');
    if (ddOld && ddOld.style.display !== 'none') {
        ddOld.style.display = 'none';
    }
});

/* =========================================================
   VISTA: LA MIA SQUADRA (STUDENTI & VIANDANTI)
   Consultazione Rosa, Punteggi per Autore e Finestra di Mercato
========================================================= */

window.renderMiaSquadraView = async function() {
    const container = document.getElementById('mia-squadra-container');
    if (!container) return;

    container.innerHTML = `
        <div class="glass text-center" style="padding: 35px 20px; border-radius: 16px;">
            <i class="fa-solid fa-spinner fa-spin" style="font-size: 2.2rem; color: var(--accent-gold); margin-bottom: 12px;"></i>
            <p style="color: var(--text-muted); margin: 0; font-size: 0.95rem;">Caricamento della tua squadra in corso...</p>
        </div>
    `;

    try {
        const user = window.auth ? window.auth.currentUser : null;
        const role = (typeof currentUserRole !== 'undefined' && currentUserRole) || localStorage.getItem('fanta_user_role') || localStorage.getItem('hub_user_role') || 'studente';
        const isStudent = (role === 'studente');
        const isViandante = (role === 'viandante' || role === 'fantamico' || role === 'guest');
        const email = (currentUserEmail || (user && user.email) || localStorage.getItem('fanta_user_email') || localStorage.getItem('hub_user_email') || '').toLowerCase().trim();
        const uid = user ? user.uid : '';
        const studentName = (user && user.displayName) || localStorage.getItem('pm_student_name') || localStorage.getItem('hub_user_name') || '';
        const studentId = localStorage.getItem('pm_student_id') || '';
        const classCode = localStorage.getItem('pm_student_class') || localStorage.getItem('hub_user_class') || localStorage.getItem('fanta_active_team_code') || '';

        const allTeams = await getAllTeams(true);
        let myTeam = null;

        let viandanteTeams = [];
        if (isStudent) {
            // 1. Ricerca per identificativo studente tra i membri
            if (uid || studentName || studentId) {
                myTeam = allTeams.find(t => {
                    if (t.status === 'archived' || t.archivedYear) return false;
                    if (!Array.isArray(t.members)) return false;
                    return t.members.some(m => {
                        if (typeof m === 'object' && m !== null) {
                            const mId = (m.studentId || m.uid || m.id || '').toLowerCase().trim();
                            const mName = (m.name || m.nickname || '').toLowerCase().trim();
                            return (uid && mId === uid.toLowerCase()) ||
                                   (studentId && mId === studentId.toLowerCase()) ||
                                   (studentName && mName === studentName.toLowerCase());
                        }
                        const strM = String(m).toLowerCase().trim();
                        return (uid && strM === uid.toLowerCase()) ||
                               (studentId && strM === studentId.toLowerCase()) ||
                               (studentName && strM === studentName.toLowerCase());
                    });
                });
            }

            // 2. Fallback per codice classe se non ancora assegnato nominalmente a una squadra specifica
            if (!myTeam && classCode) {
                const classTeams = allTeams.filter(t => {
                    if (t.status === 'archived' || t.archivedYear) return false;
                    const c = (t.classe || t.classCode || t.className || '').toUpperCase().trim();
                    return c === classCode.toUpperCase().trim();
                });
                if (classTeams.length > 0) {
                    myTeam = classTeams[0];
                }
            }
        } else {
            // Viandante: ricerca squadre per email proprietario (supporto multi-campionato per abbonati)
            viandanteTeams = allTeams.filter(t => {
                if (t.status === 'archived' || t.archivedYear) return false;
                return (email && t.ownerEmail && t.ownerEmail.toLowerCase() === email) ||
                       (t.userRole === 'viandante' && t.ownerEmail === email);
            });
            if (viandanteTeams.length > 0) {
                const activeMode = window._activeViandanteTeamMode || (viandanteTeams[0].mode || 'terze');
                myTeam = viandanteTeams.find(t => (t.mode || 'terze') === activeMode) || viandanteTeams[0];
            }
        }

        // Se nessuna squadra è stata trovata
        if (!myTeam) {
            if (isStudent) {
                container.innerHTML = `
                    <div class="glass text-center" style="padding: 35px 25px; border-radius: 16px; border: 1px solid rgba(255,255,255,0.1);">
                        <div style="font-size: 3rem; margin-bottom: 12px;">🎒</div>
                        <h2 style="font-size: 1.4rem; color: #fff; margin: 0 0 10px 0;">Nessuna Squadra Assegnata</h2>
                        <p style="font-size: 0.95rem; color: var(--text-muted); max-width: 500px; margin: 0 auto 20px auto; line-height: 1.5;">
                            Sei collegato alla classe <strong style="color: var(--accent-gold);">${classCode || '-'}</strong>.<br>
                            Il tuo docente creerà le squadre della classe a breve. Appena sarai inserito in una squadra, potrai consultare i tuoi 5 autori qui!
                        </p>
                        <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
                            <button class="btn btn-secondary" onclick="navigateTo('view-schede')"><i class="fa-solid fa-file-lines"></i> Esplora Schede Autore</button>
                            <button class="btn btn-secondary" onclick="navigateTo('view-classifiche')"><i class="fa-solid fa-trophy"></i> Vedi Classifiche</button>
                        </div>
                    </div>
                `;
            } else {
                container.innerHTML = `
                    <div class="glass text-center" style="padding: 35px 25px; border-radius: 16px; border: 1px solid rgba(212,175,55,0.25);">
                        <div style="font-size: 3rem; margin-bottom: 12px;">🧭</div>
                        <h2 style="font-size: 1.4rem; color: var(--accent-gold); margin: 0 0 10px 0;">Crea la tua Squadra Viandante</h2>
                        <p style="font-size: 0.95rem; color: var(--text-muted); max-width: 500px; margin: 0 auto 20px auto; line-height: 1.5;">
                            Non hai ancora iscritto la tua squadra al Campionato Viandanti. Scegli il tuo nome e acquista i tuoi 5 autori per scendere in campo!
                        </p>
                        <button class="btn btn-primary" onclick="navigateTo('view-squadra')" style="font-size: 1rem; padding: 12px 24px;">
                            <i class="fa-solid fa-plus-circle"></i> Crea la tua Squadra
                        </button>
                    </div>
                `;
            }
            return;
        }

        // Squadra trovata: calcolo punteggi e autori
        const teamDocId = myTeam.docId || myTeam.id;
        const teamMode = myTeam.mode || 'terze';
        const modeCfg = GAME_MODES[teamMode] || GAME_MODES.terze;
        const currentPool = modeCfg.authors || AUTHORS;

        const rawAuthors = Array.isArray(myTeam.authors) ? myTeam.authors : [];
        const isDraftComplete = !!myTeam.draftCompleted || rawAuthors.length === 5;

        // Calcolo punteggio autori
        let authPoints = 0;
        const resolvedAuthors = rawAuthors.map(aid => {
            const authorId = (typeof aid === 'object' && aid !== null) ? aid.id : aid;
            let a = currentPool.find(x => x.id === authorId);
            if (!a) {
                Object.values(GAME_MODES).forEach(cfg => {
                    if (!a && cfg.authors) a = cfg.authors.find(x => x.id === authorId);
                });
            }
            if (!a) a = AUTHORS.find(x => x.id === authorId);
            if (!a) return { id: authorId, name: authorId, cost: 0, points: 0, isPointsRevealed: false, image: 'assets/branding/fantaletteratura-badge.png' };

            if (a.isPointsRevealed) {
                authPoints += (a.points || 0);
            }
            return a;
        });

        const missionPoints = (myTeam.missionsCompleted || 0) * 5;
        const minigamePoints = (myTeam.minigamePoints || 0);
        const totalPoints = authPoints + (isStudent ? missionPoints : minigamePoints);

        // Calcolo posizione in classifica
        const targetType = window.getTeamType ? window.getTeamType(myTeam) : (isStudent ? 'scuola' : 'viandante');
        const peers = allTeams.filter(t => {
            const tType = window.getTeamType ? window.getTeamType(t) : (t.teamType || 'scuola');
            return tType === targetType && (t.mode || 'terze') === teamMode;
        });
        peers.sort((a, b) => (b.points || 0) - (a.points || 0));
        const rankIndex = peers.findIndex(p => (p.docId || p.id) === teamDocId);
        const rankDisplay = rankIndex >= 0 ? `#${rankIndex + 1}` : '-';

        // Verifica finestra di mercato
        const isMarketOpen = (window.ImprevistiService && typeof window.ImprevistiService.isMarketOpenToday === 'function') 
            ? window.ImprevistiService.isMarketOpenToday() 
            : false;
        const hasUsedExchange = !!myTeam.mercatoExchangeUsed;

        // Membri della squadra (se presenti)
        const membersList = Array.isArray(myTeam.members) ? myTeam.members : [];
        const membersBadgesHtml = membersList.map(m => {
            const mName = (typeof m === 'object' && m !== null) ? (m.nickname || m.name) : String(m);
            return `<span style="display: inline-flex; align-items: center; gap: 4px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); padding: 4px 10px; border-radius: 20px; font-size: 0.8rem; color: #f1f5f9;"><i class="fa-solid fa-user-graduate" style="color: var(--accent-gold); font-size: 0.72rem;"></i> ${mName}</span>`;
        }).join('');

        // Selettore Multi-Squadra per Viandante con Abbonamento
        let viandanteSelectorHtml = '';
        if (isViandante && viandanteTeams.length > 1) {
            viandanteSelectorHtml = `
                <div style="display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap; align-items: center;">
                    <span style="font-size: 0.78rem; color: var(--text-muted); font-weight: 700; text-transform: uppercase;">Le tue Squadre:</span>
                    ${viandanteTeams.map(t => {
                        const tMode = t.mode || 'terze';
                        const tCfg = GAME_MODES[tMode] || GAME_MODES.terze;
                        const isSelected = (t.docId || t.id) === (myTeam.docId || myTeam.id);
                        return `
                            <button type="button" class="btn" onclick="window._activeViandanteTeamMode='${tMode}'; window.renderMiaSquadraView();" style="padding: 6px 14px; font-size: 0.82rem; border-radius: 20px; font-weight: 700; cursor: pointer; ${isSelected ? 'background: linear-gradient(135deg, var(--accent-gold), #b89628); color: #000; border: none; box-shadow: 0 2px 8px rgba(212,175,55,0.3);' : 'background: rgba(255,255,255,0.06); color: #cbd5e1; border: 1px solid rgba(255,255,255,0.15);'}">
                                ${tCfg.emoji || '📘'} ${t.name} (${t.points || 0} pt)
                            </button>
                        `;
                    }).join('')}
                    ${viandanteTeams.length < 3 ? `
                        <button type="button" class="btn btn-secondary" onclick="navigateTo('view-squadra')" style="padding: 6px 14px; font-size: 0.82rem; border-radius: 20px; border-color: rgba(212,175,55,0.4); color: var(--accent-gold); cursor: pointer;">
                            <i class="fa-solid fa-plus"></i> Altro Campionato
                        </button>
                    ` : ''}
                </div>
            `;
        } else if (isViandante && viandanteTeams.length === 1 && window.currentUserPiano && window.currentUserPiano.toLowerCase().includes('viandante')) {
            viandanteSelectorHtml = `
                <div style="display: flex; justify-content: flex-end; margin-bottom: 12px;">
                    <button type="button" class="btn btn-secondary" onclick="navigateTo('view-squadra')" style="padding: 5px 14px; font-size: 0.8rem; border-radius: 20px; border-color: rgba(212,175,55,0.4); color: var(--accent-gold); cursor: pointer;">
                        <i class="fa-solid fa-plus"></i> Iscrivi squadra in un altro campionato
                    </button>
                </div>
            `;
        }

        // Rendering HTML Completo della Scheda Squadra
        container.innerHTML = `
            ${viandanteSelectorHtml}
            <!-- HEADER SQUADRA -->
            <div class="glass" style="padding: 22px 24px; border-radius: 16px; margin-bottom: 20px; border: 1px solid rgba(212,175,55,0.3); background: rgba(15,23,42,0.65);">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; margin-bottom: 12px;">
                    <div>
                        <span style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 1px; font-weight: 800; color: var(--accent-gold); background: rgba(212,175,55,0.15); padding: 3px 10px; border-radius: 12px;">
                            🏆 LA TUA SQUADRA
                        </span>
                        <h2 style="margin: 8px 0 4px 0; font-family: var(--font-heading); font-size: 1.6rem; color: #fff;">
                            ${myTeam.name || 'Squadra Senza Nome'}
                        </h2>
                        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 6px;">
                            ${isStudent 
                                ? `<span style="font-size: 0.85rem; color: #cbd5e1;"><i class="fa-solid fa-school" style="color: var(--primary-color);"></i> Classe: <strong style="color: #fff;">${myTeam.classe || myTeam.className || classCode || '-'}</strong></span>`
                                : `<span style="font-size: 0.85rem; color: #cbd5e1;"><i class="fa-solid fa-compass" style="color: var(--accent-gold);"></i> Profilo: <strong style="color: #fff;">Viandante Singolo</strong></span>`
                            }
                            <span class="mode-badge ${modeCfg.colorClass}" style="font-size: 0.75rem; padding: 3px 8px; border-radius: 6px;">
                                ${modeCfg.emoji} ${modeCfg.shortLabel}
                            </span>
                        </div>
                    </div>
                    <div style="text-align: right;">
                        <button class="btn btn-secondary" onclick="navigateTo('view-classifiche')" style="padding: 6px 14px; font-size: 0.82rem; border-radius: 20px;">
                            <i class="fa-solid fa-trophy"></i> Classifiche
                        </button>
                    </div>
                </div>

                ${membersList.length > 0 ? `
                    <div style="border-top: 1px solid rgba(255,255,255,0.08); padding-top: 12px; margin-top: 12px;">
                        <span style="font-size: 0.75rem; color: var(--text-muted); display: block; margin-bottom: 6px; font-weight: 600;">COMPAGNI DI SQUADRA (${membersList.length}/5):</span>
                        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                            ${membersBadgesHtml}
                        </div>
                    </div>
                ` : ''}
            </div>

            <!-- KPI PUNTEGGI IN TEMPO REALE -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin-bottom: 22px;">
                <div class="glass text-center" style="padding: 14px; border-radius: 14px; border: 1px solid rgba(212,175,55,0.3); background: rgba(212,175,55,0.06);">
                    <div style="font-size: 0.72rem; color: var(--accent-gold); font-weight: 700; text-transform: uppercase;">Punti Totali</div>
                    <div style="font-size: 1.8rem; font-weight: 900; color: #fff; margin-top: 2px;">${totalPoints}</div>
                </div>
                <div class="glass text-center" style="padding: 14px; border-radius: 14px; border: 1px solid rgba(255,255,255,0.08);">
                    <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700; text-transform: uppercase;">Punti Autori</div>
                    <div style="font-size: 1.5rem; font-weight: 800; color: #86efac; margin-top: 2px;">${authPoints}</div>
                </div>
                <div class="glass text-center" style="padding: 14px; border-radius: 14px; border: 1px solid rgba(255,255,255,0.08);">
                    <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700; text-transform: uppercase;">${isStudent ? 'Punti Missioni' : 'Punti Giochi'}</div>
                    <div style="font-size: 1.5rem; font-weight: 800; color: #38bdf8; margin-top: 2px;">${isStudent ? missionPoints : minigamePoints}</div>
                </div>
                <div class="glass text-center" style="padding: 14px; border-radius: 14px; border: 1px solid rgba(255,255,255,0.08);">
                    <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700; text-transform: uppercase;">Posizione</div>
                    <div style="font-size: 1.5rem; font-weight: 800; color: var(--accent-gold); margin-top: 2px;">${rankDisplay}</div>
                </div>
            </div>

            <!-- BANNER FINESTRA DI MERCATO & SOSTITUZIONI -->
            <div style="margin-bottom: 22px;">
                ${isMarketOpen ? `
                    <div class="glass" style="padding: 16px 20px; border-radius: 14px; border: 1.5px solid #38bdf8; background: rgba(56,189,248,0.1); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
                        <div style="display: flex; align-items: center; gap: 12px;">
                            <div style="font-size: 1.8rem; color: #38bdf8;">🔁</div>
                            <div>
                                <strong style="color: #38bdf8; font-size: 0.95rem; display: block;">Finestra di Mercato Aperta!</strong>
                                <span style="font-size: 0.82rem; color: #e2e8f0;">
                                    ${hasUsedExchange 
                                        ? 'Hai già effettuato la sostituzione di riparazione per questa sessione.' 
                                        : 'Puoi effettuare 1 sostituzione strategica nella tua cinquina di autori.'}
                                </span>
                            </div>
                        </div>
                        ${hasUsedExchange ? `
                            <span class="badge" style="background: rgba(34,197,94,0.2); color: #86efac; border: 1px solid rgba(34,197,94,0.3); padding: 6px 12px; border-radius: 20px; font-size: 0.8rem; font-weight: 700;">
                                <i class="fa-solid fa-check"></i> Cambio già utilizzato
                            </span>
                        ` : `
                            <span class="badge" style="background: rgba(56,189,248,0.2); color: #38bdf8; border: 1px solid rgba(56,189,248,0.3); padding: 6px 12px; border-radius: 20px; font-size: 0.8rem; font-weight: 700;">
                                1 Cambio Disponibile
                            </span>
                        `}
                    </div>
                ` : `
                    <div class="glass" style="padding: 12px 18px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.06); background: rgba(0,0,0,0.25); display: flex; align-items: center; gap: 10px; font-size: 0.85rem; color: var(--text-muted);">
                        <i class="fa-solid fa-lock" style="color: var(--text-muted); font-size: 1rem;"></i>
                        <span><strong>Mercato Chiuso:</strong> La rosa dei 5 autori è confermata. Le sostituzioni si apriranno nelle finestre ufficiali annunciate dalla Gazzetta.</span>
                    </div>
                `}
            </div>

            <!-- SEZIONE AUTORI (DRAFT vs ROSA COMPLETA) -->
            ${!isDraftComplete ? `
                <div class="glass text-center" style="padding: 30px 20px; border-radius: 16px; border: 2px dashed var(--accent-gold); background: rgba(212,175,55,0.06); margin-bottom: 25px;">
                    <div style="font-size: 3rem; margin-bottom: 10px;">⭐</div>
                    <h3 style="color: var(--accent-gold); font-size: 1.35rem; margin: 0 0 8px 0;">Componi i 5 Autori della tua Squadra</h3>
                    <p style="font-size: 0.92rem; color: #f1f5f9; max-width: 520px; margin: 0 auto 20px auto; line-height: 1.5;">
                        ${isStudent 
                            ? 'Uno studente del gruppo può completare la formazione per tutta la squadra! Scegliete insieme i 5 autori letterari rispettando il budget di 20.000 lire.'
                            : 'Acquista i tuoi 5 autori letterari per scendere in campo nel rispetto del budget di 20.000 lire.'}
                    </p>
                    <button class="btn" onclick="window.avviaDraftSquadra('${teamDocId}')" style="background: linear-gradient(135deg, var(--accent-gold), #b89628); color: #1a1614; font-weight: 800; font-size: 1.05rem; padding: 14px 32px; border-radius: 14px; border: none; cursor: pointer; box-shadow: 0 4px 18px rgba(212,175,55,0.35);">
                        <i class="fa-solid fa-wand-magic-sparkles"></i> Scegli i 5 Autori Adesso
                    </button>
                </div>
            ` : `
                <div>
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
                        <h3 style="margin: 0; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px;">
                            <i class="fa-solid fa-star text-gold"></i> I 5 Autori Schierati
                        </h3>
                        <span style="font-size: 0.8rem; color: var(--text-muted);">Budget residuo: <strong style="color: var(--accent-gold);">${myTeam.budgetRemaining ? myTeam.budgetRemaining.toLocaleString('it-IT') : 0} lire</strong></span>
                    </div>

                    <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px;">
                        ${resolvedAuthors.map(author => {
                            const isRevealed = !!author.isPointsRevealed;
                            const ptsBadge = isRevealed 
                                ? `<span class="badge" style="background: rgba(34,197,94,0.2); color: #86efac; border: 1px solid rgba(34,197,94,0.3); font-weight: 700; font-size: 0.82rem; padding: 3px 8px; border-radius: 6px;">+${author.points || 0} pt</span>`
                                : `<span class="badge" style="background: rgba(255,255,255,0.06); color: var(--text-muted); font-size: 0.75rem; padding: 3px 8px; border-radius: 6px;" title="Punti non ancora sbloccati dal Game Master"><i class="fa-solid fa-eye-slash"></i> ? pt</span>`;

                            const canSubstitute = isMarketOpen && !hasUsedExchange;

                            return `
                                <div class="glass" style="padding: 14px; border-radius: 14px; border: 1px solid rgba(255,255,255,0.08); display: flex; flex-direction: column; justify-content: space-between; gap: 10px; background: rgba(0,0,0,0.35);">
                                    <div style="display: flex; align-items: center; gap: 12px;">
                                        <div style="width: 52px; height: 52px; flex-shrink: 0; border-radius: 50%; overflow: hidden; border: 2px solid var(--accent-gold); background: #000; box-shadow: 0 2px 8px rgba(0,0,0,0.4);">
                                            <img src="${author.image || 'assets/branding/fantaletteratura-badge.png'}" alt="${author.name}" style="width: 100%; height: 100%; object-fit: cover; aspect-ratio: 1/1;">
                                        </div>
                                        <div style="flex: 1; min-width: 0;">
                                            <div style="font-weight: 700; color: #fff; font-size: 0.95rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                                ${author.name}
                                            </div>
                                            <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 2px;">
                                                Costo: <span style="color: var(--accent-gold); font-weight: 600;">${(author.cost || 0).toLocaleString('it-IT')} lire</span>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 8px;">
                                        <div>${ptsBadge}</div>
                                        ${canSubstitute ? `
                                            <button type="button" class="btn btn-secondary" onclick="window.apriSostituzioneMercato('${author.id}', ${author.cost || 0}, '${teamDocId}', '${teamMode}')" style="padding: 4px 10px; font-size: 0.75rem; border-radius: 8px; border-color: #38bdf8; color: #38bdf8; cursor: pointer;">
                                                <i class="fa-solid fa-repeat"></i> Sostituisci
                                            </button>
                                        ` : ''}
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            `}
        `;

    } catch (err) {
        console.error("Errore renderMiaSquadraView:", err);
        container.innerHTML = `
            <div class="glass text-center" style="padding: 25px; border-radius: 14px; color: var(--danger-color);">
                <i class="fa-solid fa-triangle-exclamation" style="font-size: 2rem; margin-bottom: 8px;"></i>
                <p>Impossibile caricare i dati della squadra. Riprova tra poco.</p>
            </div>
        `;
    }
};

/* =========================================================
   MODULO DI SOSTITUZIONE: MERCATO RIPARAZIONE
========================================================= */

window._currentMercatoSwap = null;

window.apriSostituzioneMercato = async function(oldAuthorId, oldAuthorCost, teamDocId, mode) {
    const modal = document.getElementById('modal-sostituzione-mercato');
    const infoBox = document.getElementById('mercato-info-box');
    const grid = document.getElementById('mercato-autori-disponibili');
    if (!modal || !infoBox || !grid) return;

    try {
        const teamDocRef = await window.fanta_db.getTeamDocRef(teamDocId);
        const teamSnap = await teamDocRef.get();
        if (!teamSnap.exists) { alert("Squadra non trovata."); return; }
        const teamData = teamSnap.data() || {};

        if (teamData.mercatoExchangeUsed) {
            alert("Hai già effettuato la sostituzione consentita per questa sessione di mercato!");
            return;
        }

        const modeCfg = GAME_MODES[mode || teamData.mode || 'terze'] || GAME_MODES.terze;
        const pool = modeCfg.authors || AUTHORS;
        const oldAuthor = pool.find(a => a.id === oldAuthorId) || AUTHORS.find(a => a.id === oldAuthorId) || { id: oldAuthorId, name: oldAuthorId, cost: oldAuthorCost };

        const currentBudgetRemaining = Number(teamData.budgetRemaining || 0);
        const maxBudgetAvailable = currentBudgetRemaining + Number(oldAuthorCost || oldAuthor.cost || 0);

        window._currentMercatoSwap = {
            teamDocId: teamDocId,
            oldAuthorId: oldAuthorId,
            oldAuthorName: oldAuthor.name,
            oldAuthorCost: Number(oldAuthorCost || oldAuthor.cost || 0),
            maxBudgetAvailable: maxBudgetAvailable,
            teamAuthors: Array.isArray(teamData.authors) ? teamData.authors : [],
            mode: mode || teamData.mode || 'terze'
        };

        infoBox.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                <div>
                    <span style="font-size:0.75rem; color:var(--text-muted); text-transform:uppercase;">Autore da Svincolare:</span>
                    <div style="font-weight:700; color:#fff; font-size:1.05rem;">${oldAuthor.name}</div>
                    <small style="color:#86efac;">Recuperi: +${(Number(oldAuthorCost || oldAuthor.cost || 0)).toLocaleString('it-IT')} lire</small>
                </div>
                <div style="text-align:right;">
                    <span style="font-size:0.75rem; color:var(--text-muted); text-transform:uppercase;">Budget Massimo Disponibile:</span>
                    <div style="font-weight:900; color:var(--accent-gold); font-size:1.3rem;">${maxBudgetAvailable.toLocaleString('it-IT')} lire</div>
                </div>
            </div>
        `;

        // Filtra autori disponibili: appartengono al campionato corrente e non sono già schierati
        const currentAuthorIds = window._currentMercatoSwap.teamAuthors.map(a => (typeof a === 'object' && a !== null) ? a.id : a);
        const candidates = pool.filter(a => a && a.id !== oldAuthorId && !currentAuthorIds.includes(a.id));

        grid.innerHTML = candidates.map(candidate => {
            const cost = Number(candidate.cost || 0);
            const isAffordable = cost <= maxBudgetAvailable;

            return `
                <div class="glass" style="padding:10px; border-radius:12px; border:1px solid ${isAffordable ? 'rgba(56,189,248,0.3)' : 'rgba(255,255,255,0.06)'}; background:rgba(0,0,0,0.4); text-align:center; display:flex; flex-direction:column; justify-content:space-between; opacity:${isAffordable ? '1' : '0.5'};">
                    <div>
                        <img src="${candidate.image || 'assets/branding/fantaletteratura-badge.png'}" alt="${candidate.name}" style="width:42px; height:42px; border-radius:50%; object-fit:cover; margin:0 auto 6px auto; display:block; border:1.5px solid ${isAffordable ? '#38bdf8' : '#64748b'};">
                        <div style="font-size:0.82rem; font-weight:700; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${candidate.name}</div>
                        <div style="font-size:0.72rem; color:var(--accent-gold); font-weight:600;">${cost.toLocaleString('it-IT')} lire</div>
                    </div>
                    <div style="margin-top:8px;">
                        ${isAffordable ? `
                            <button type="button" class="btn" onclick="window.confermaSostituzioneMercato('${candidate.id}')" style="width:100%; padding:5px 8px; font-size:0.75rem; font-weight:700; background:linear-gradient(135deg, #38bdf8, #0284c7); color:#fff; border:none; border-radius:6px; cursor:pointer;">
                                Inserisci
                            </button>
                        ` : `
                            <button type="button" class="btn btn-secondary" disabled style="width:100%; padding:5px 8px; font-size:0.72rem; opacity:0.5; border-radius:6px;">
                                Fuori Budget
                            </button>
                        `}
                    </div>
                </div>
            `;
        }).join('');

        modal.style.display = 'block';

    } catch (err) {
        console.error("Errore apertura sostituzione mercato:", err);
        alert("Impossibile caricare il catalogo di mercato.");
    }
};

window.chiudiSostituzioneMercato = function() {
    const modal = document.getElementById('modal-sostituzione-mercato');
    if (modal) modal.style.display = 'none';
    window._currentMercatoSwap = null;
};

window.confermaSostituzioneMercato = async function(newAuthorId) {
    if (!window._currentMercatoSwap) return;

    const { teamDocId, oldAuthorId, oldAuthorName, oldAuthorCost, maxBudgetAvailable, teamAuthors, mode } = window._currentMercatoSwap;
    const modeCfg = GAME_MODES[mode || 'terze'] || GAME_MODES.terze;
    const pool = modeCfg.authors || AUTHORS;
    const newAuthor = pool.find(a => a.id === newAuthorId) || AUTHORS.find(a => a.id === newAuthorId);

    if (!newAuthor) { alert("Autore selezionato non valido."); return; }

    const newCost = Number(newAuthor.cost || 0);
    if (newCost > maxBudgetAvailable) {
        alert(`Budget insufficiente! Hai a disposizione ${maxBudgetAvailable} lire, mentre ${newAuthor.name} costa ${newCost} lire.`);
        return;
    }

    if (!confirm(`Confermi la sostituzione?\n\nCedi: ${oldAuthorName}\nAcquisti: ${newAuthor.name}\n\nQuesta azione utilizzerà il cambio a disposizione della tua squadra per questa sessione di mercato.`)) {
        return;
    }

    try {
        const teamDocRef = await window.fanta_db.getTeamDocRef(teamDocId);
        
        // Sostituisci l'autore nell'array mantenendo la posizione
        const updatedAuthors = teamAuthors.map(a => {
            const aid = (typeof a === 'object' && a !== null) ? a.id : a;
            return (aid === oldAuthorId) ? newAuthor.id : aid;
        });

        const newRemaining = maxBudgetAvailable - newCost;

        await teamDocRef.update({
            authors: updatedAuthors,
            budgetRemaining: newRemaining,
            mercatoExchangeUsed: true,
            lastUpdated: new Date().toISOString()
        });

        window.chiudiSostituzioneMercato();
        alert(`Sostituzione confermata con successo! ${newAuthor.name} è ora schierato nella tua squadra.`);

        if (typeof window.renderMiaSquadraView === 'function') {
            await window.renderMiaSquadraView();
        }

    } catch (err) {
        console.error("Errore salvataggio sostituzione mercato:", err);
        alert("Errore durante la registrazione del cambio: " + err.message);
    }
};

