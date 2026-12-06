// =========================================================
// SERVIZIO CALENDARIO USCITE & AUTO-VALIDAZIONE FANTALETTERATURA
// =========================================================

window.CalendarService = {
    _overrides: {}, // { [releaseId]: { date: 'YYYY-MM-DD', forced: boolean, blocked: boolean } }
    _isInitialized: false,

    async init() {
        if (this._isInitialized) return;
        this._isInitialized = true;

        // 1. Carica configurazione locale/cache
        try {
            const cached = localStorage.getItem('fanta_calendar_overrides');
            if (cached) this._overrides = JSON.parse(cached);
        } catch (e) {}

        // 2. Ascolta modifiche in tempo reale da Firestore
        const db = window.db || window.fbDb || (typeof firebase !== 'undefined' && firebase.firestore ? firebase.firestore() : null);
        if (db) {
            try {
                db.collection('fanta_calendar').doc('releases_config')
                    .onSnapshot(async (doc) => {
                        if (doc && doc.exists) {
                            const data = doc.data() || {};
                            this._overrides = data.overrides || {};
                            try {
                                localStorage.setItem('fanta_calendar_overrides', JSON.stringify(this._overrides));
                            } catch (e) {}
                            
                            // Applica subito le validazioni
                            this.applyCalendarValidations();
                            
                            // Notifica la UI admin se aperta
                            if (typeof window.renderAdminCalendario === 'function') {
                                window.renderAdminCalendario();
                            }
                            if (typeof window.renderAdminImprevisti === 'function') {
                                window.renderAdminImprevisti();
                            }
                            // Aggiorna la griglia autori se la schermata di selezione è attiva
                            if (typeof window.populateAuthorSelects === 'function' && document.getElementById('author-grid')) {
                                window.populateAuthorSelects(window.currentTeamMode || 'terze');
                            }
                        } else if (doc && !doc.exists) {
                            // Se non esiste ancora su Firestore, salva la struttura predefinita con le 18 uscite
                            const baseReleases = typeof CALENDAR_RELEASES !== 'undefined' ? CALENDAR_RELEASES : [];
                            try {
                                await db.collection('fanta_calendar').doc('releases_config').set({
                                    releases: baseReleases,
                                    overrides: this._overrides || {},
                                    season: '2026-2027',
                                    totalReleases: baseReleases.length,
                                    lastUpdated: new Date().toISOString(),
                                    updatedBy: (window.Auth && window.Auth.getUser && window.Auth.getUser().email) || 'admin'
                                }, { merge: true });
                            } catch (errInit) {
                                // Se l'utente corrente non ha permessi di scrittura, continua con i dati base locali
                            }
                        }
                    }, (err) => {
                        console.warn("Errore listener Firestore calendario:", err);
                    });
            } catch (e) {
                console.warn("Inizializzazione listener calendario fallita:", e);
            }
        }

        // Applica le validazioni iniziali
        this.applyCalendarValidations();
    },

    CLASSIC_HAZARDS: [
        "⚜️ Dante cacciato da Firenze: L'esilio costa caro (-2 punti a Dante)",
        "🎲 Foscolo perde tutto a Londra: Debiti di gioco in esilio (-2 punti a Ugo Foscolo)",
        "🌙 Leopardi e il Passero Solitario: Malinconia e studio matto (-1 punto a Giacomo Leopardi)",
        "🔥 Boccaccio sotto Censura: Novelle scandalose del Decameron all'Indice (-3 punti a Giovanni Boccaccio)",
        "🌾 Verga e la Lupa: Dramma rusticano e gelosie in Sicilia (-2 punti a Giovanni Verga)",
        "🌊 Manzoni sciacqua i panni in Arno: Italiano perfetto e successo morale (+3 punti ad Alessandro Manzoni)",
        "👑 Petrarca incoronato in Campidoglio: Trionfo poetico d'alloro a Roma (+4 punti a Francesco Petrarca)",
        "🏆 Carducci vince il Premio Nobel: Primo italiano a trionfare a Stoccolma (+4 punti a Giosuè Carducci)",
        "🏰 Ariosto alla Corte Estense: Gran successo dell'Orlando Furioso tra i duchi (+3 punti a Ludovico Ariosto)",
        "🌲 Calvino scopre il Barone Rampante: Bestseller travolgente (+3 punti a Italo Calvino)",
        "🎭 Pirandello e la Maschera Nuda: Trionfo teatrale per Sei Personaggi (+3 punti a Luigi Pirandello)",
        "✈️ D'Annunzio e il Volo su Vienna: Gesto patriottico e gloria nei salotti (+3 punti a Gabriele D'Annunzio)"
    ],

    getReleases() {
        const baseReleases = typeof CALENDAR_RELEASES !== 'undefined' ? CALENDAR_RELEASES : [];
        const todayStr = this.getTodayDateString();
        const d = new Date();
        const currYear = d.getFullYear();
        const currMonth = d.getMonth() + 1;
        const schoolYearStart = (currMonth >= 9) ? currYear : (currYear - 1);

        return baseReleases.map(rel => {
            const ov = this._overrides[rel.id] || {};
            let effectiveDate = ov.date || rel.date;

            // Se la data proviene dal calendario base senza override, normalizza l'anno all'anno scolastico attivo
            if (!ov.date && rel.date && rel.date.length === 10) {
                const parts = rel.date.split('-');
                const baseMonth = parseInt(parts[1], 10);
                const targetYear = (baseMonth >= 9) ? schoolYearStart : (schoolYearStart + 1);
                effectiveDate = `${targetYear}-${parts[1]}-${parts[2]}`;
            }

            const isForced = ov.forced === true;
            const isBlocked = ov.blocked === true;
            const hazardText = ov.hazardText !== undefined ? ov.hazardText : (rel.hazardText || '');
            const isMarketOpen = ov.isMarketOpen === true;
            
            // Un'uscita è rilasciata se forzata, oppure se oggi >= data e NON è bloccata
            const isDateReached = todayStr >= effectiveDate;
            const isReleased = (isForced || isDateReached) && !isBlocked;

            let status = 'scheduled'; // 'scheduled' | 'released' | 'forced' | 'blocked'
            if (isBlocked) status = 'blocked';
            else if (isForced) status = 'forced';
            else if (isDateReached) status = 'released';

            return {
                ...rel,
                effectiveDate,
                isForced,
                isBlocked,
                isReleased,
                status,
                hazardText,
                isMarketOpen
            };
        });
    },

    getTodayDateString() {
        const d = new Date();
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    },

    applyCalendarValidations() {
        const releases = this.getReleases();
        const releasedAuthorIds = new Set();

        releases.forEach(rel => {
            if (rel.isReleased && Array.isArray(rel.authorIds)) {
                rel.authorIds.forEach(id => releasedAuthorIds.add(id));
            }
        });

        // Applica a tutte le pool di autori in GAME_MODES
        if (typeof GAME_MODES !== 'undefined') {
            Object.keys(GAME_MODES).forEach(modeKey => {
                const mode = GAME_MODES[modeKey];
                if (mode && Array.isArray(mode.authors)) {
                    mode.authors.forEach(a => {
                        a.isPointsRevealed = releasedAuthorIds.has(a.id);
                        a.isSchedaRevealed = releasedAuthorIds.has(a.id);
                    });
                }
            });
        }

        // Applica ad AUTHORS globale se presente
        if (typeof AUTHORS !== 'undefined' && Array.isArray(AUTHORS)) {
            AUTHORS.forEach(a => {
                a.isPointsRevealed = releasedAuthorIds.has(a.id);
                a.isSchedaRevealed = releasedAuthorIds.has(a.id);
            });
        }
        if (typeof AUTHORS_SECONDE !== 'undefined' && Array.isArray(AUTHORS_SECONDE)) {
            AUTHORS_SECONDE.forEach(a => {
                a.isPointsRevealed = releasedAuthorIds.has(a.id);
                a.isSchedaRevealed = releasedAuthorIds.has(a.id);
            });
        }
        if (typeof AUTHORS_INTERNAZIONALI !== 'undefined' && Array.isArray(AUTHORS_INTERNAZIONALI)) {
            AUTHORS_INTERNAZIONALI.forEach(a => {
                a.isPointsRevealed = releasedAuthorIds.has(a.id);
                a.isSchedaRevealed = releasedAuthorIds.has(a.id);
            });
        }

        console.log(`📅 CalendarService: validate ${releasedAuthorIds.size} entità autore in base al calendario.`);
    },

    isAuthorReleased(authorId) {
        if (!authorId) return false;
        const releases = this.getReleases();
        return releases.some(rel => rel.isReleased && Array.isArray(rel.authorIds) && rel.authorIds.includes(authorId));
    },

    async updateReleaseDate(releaseId, newDate) {
        if (!newDate) return;
        if (!this._overrides[releaseId]) this._overrides[releaseId] = {};
        this._overrides[releaseId].date = newDate;
        await this._saveOverrides();
    },

    async forceRelease(releaseId, forcedState) {
        if (!this._overrides[releaseId]) this._overrides[releaseId] = {};
        this._overrides[releaseId].forced = forcedState;
        if (forcedState) this._overrides[releaseId].blocked = false;
        await this._saveOverrides();
    },

    async blockRelease(releaseId, blockedState) {
        if (!this._overrides[releaseId]) this._overrides[releaseId] = {};
        this._overrides[releaseId].blocked = blockedState;
        if (blockedState) this._overrides[releaseId].forced = false;
        await this._saveOverrides();
    },

    async updateReleaseHazard(releaseId, hazardText) {
        if (!this._overrides[releaseId]) this._overrides[releaseId] = {};
        this._overrides[releaseId].hazardText = (hazardText || '').trim();
        await this._saveOverrides();
    },

    async updateReleaseMarket(releaseId, isMarketOpen) {
        if (!this._overrides[releaseId]) this._overrides[releaseId] = {};
        this._overrides[releaseId].isMarketOpen = isMarketOpen === true;
        await this._saveOverrides();
    },

    async resetRelease(releaseId) {
        if (this._overrides[releaseId]) {
            delete this._overrides[releaseId];
            await this._saveOverrides();
        }
    },

    _getEasterTuesdayString(year) {
        // Calcolo Domenica di Pasqua (algoritmo gregoriano di Meeus/Jones/Butcher) + 2 giorni = Martedì di Pasqua
        const a = year % 19;
        const b = Math.floor(year / 100);
        const c = year % 100;
        const d = Math.floor(b / 4);
        const e = b % 4;
        const f = Math.floor((b + 8) / 25);
        const g = Math.floor((b - f + 1) / 3);
        const h = (19 * a + b - d - g + 15) % 30;
        const i = Math.floor(c / 4);
        const k = c % 4;
        const l = (32 + 2 * e + 2 * i - h - k) % 7;
        const m = Math.floor((a + 11 * h + 22 * l) / 451);
        const month = Math.floor((h + l - 7 * m + 114) / 31);
        const day = ((h + l - 7 * m + 114) % 31) + 1;
        const easterTue = new Date(year, month - 1, day + 2, 12, 0, 0);
        const y = easterTue.getFullYear();
        const mo = String(easterTue.getMonth() + 1).padStart(2, '0');
        const da = String(easterTue.getDate()).padStart(2, '0');
        return `${y}-${mo}-${da}`;
    },

    async generateScheduleForSchoolYear(startDateStr) {
        if (!startDateStr) throw new Error("Data di inizio non valida.");
        
        const baseReleases = typeof CALENDAR_RELEASES !== 'undefined' ? CALENDAR_RELEASES : [];
        if (baseReleases.length === 0) throw new Error("Nessuna uscita configurata.");

        const startParts = startDateStr.split('-').map(Number);
        const startMonth = startParts[1];
        const isSecondTermStart = startMonth >= 1 && startMonth <= 3;
        const easterYear = isSecondTermStart ? startParts[0] : (startParts[0] + 1);
        const easterTuesdayStr = this._getEasterTuesdayString(easterYear);

        let curDate = new Date(startParts[0], startParts[1] - 1, startParts[2], 12, 0, 0);

        const newOverrides = {};

        baseReleases.forEach((rel, index) => {
            // Salta automaticamente il martedì delle vacanze di Pasqua
            let y = curDate.getFullYear();
            let m = String(curDate.getMonth() + 1).padStart(2, '0');
            let d = String(curDate.getDate()).padStart(2, '0');
            let dateFormatted = `${y}-${m}-${d}`;

            if (isSecondTermStart && dateFormatted === easterTuesdayStr) {
                curDate.setDate(curDate.getDate() + 7);
                y = curDate.getFullYear();
                m = String(curDate.getMonth() + 1).padStart(2, '0');
                d = String(curDate.getDate()).padStart(2, '0');
                dateFormatted = `${y}-${m}-${d}`;
            }

            newOverrides[rel.id] = {
                date: dateFormatted,
                forced: false,
                blocked: false
            };

            // Cadenza: 7 giorni a martedì alternati (14 giorni per singolo campionato) se avvio nel 2° quadrimestre (Gen-Mar),
            // oppure 14 giorni da autunno a fine aprile + sprint settimanale a maggio se avvio autunnale (Set-Dic)
            const stepDays = isSecondTermStart ? 7 : ((index >= 12) ? 7 : 14);
            curDate.setDate(curDate.getDate() + stepDays);
        });

        this._overrides = newOverrides;
        await this._saveOverrides();
        return this.getReleases();
    },

    async _saveOverrides() {
        try {
            localStorage.setItem('fanta_calendar_overrides', JSON.stringify(this._overrides));
            const db = window.db || window.fbDb || (typeof firebase !== 'undefined' && firebase.firestore ? firebase.firestore() : null);
            if (db) {
                await db.collection('fanta_calendar').doc('releases_config').set({
                    overrides: this._overrides,
                    lastUpdated: new Date().toISOString(),
                    updatedBy: (window.Auth && window.Auth.getUser && window.Auth.getUser().email) || 'admin'
                }, { merge: true });
            }
            this.applyCalendarValidations();
            if (typeof window.renderAdminCalendario === 'function') window.renderAdminCalendario();
            if (typeof window.renderAdminAutori === 'function') window.renderAdminAutori();
            if (typeof window.renderAdminImprevisti === 'function') window.renderAdminImprevisti();
        } catch (e) {
            console.error("Errore salvataggio modifiche calendario:", e);
            alert("Errore salvataggio su Cloud: " + e.message);
        }
    }
};

// Auto-inizializzazione al caricamento dello script
document.addEventListener('DOMContentLoaded', () => {
    window.CalendarService.init();
});
if (document.readyState === 'complete' || document.readyState === 'interactive') {
    window.CalendarService.init();
}
