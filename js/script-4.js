        // UNUSED: nothing calls diagnosisDatabase. generateDiagnosis was removed.
        // Do not surface these strings.
        // ============= REFERENCE PATTERN DATABASE =============
        const diagnosisDatabase = {
            fever: { symptoms: "High temperature (>38°C)", meds: ["Ref: Acetaminophen (500-1000mg)", "Ref: Ibuprofen (200-400mg with food)"], actions: "Monitor for dehydration signs, document fluid intake, and note cooling measures if above 40°C." },
            hypothermia: { symptoms: "Low temperature (<35°C)", meds: ["Ref: Passive rewarming measures"], actions: "Critical hypothermia pattern. Follow your institution's thermal regulation protocol and report immediately." },
            hypertensiveCrisis: { symptoms: "BP ≥180/120", meds: ["No OTC intervention indicated"], actions: "This pattern is described as a hypertensive emergency. Report immediately." },
            hypertension: { symptoms: "BP 140-179 systolic or 90-119 diastolic", meds: ["Ref: Lifestyle modifications (sodium reduction, rest)"], actions: "Recheck BP in 5 to 10 minutes and document associated symptoms such as headache, chest pain, or shortness of breath." },
            tachycardia: { symptoms: "Heart rate >100 BPM", meds: ["Ref: Non-pharmacological interventions (positioning, environment)"], actions: "Assess for contributing factors such as pain, anxiety, or fever, and document rhythm characteristics." },
            bradycardia: { symptoms: "Heart rate <60 BPM (abnormal)", meds: ["Ref: Monitor and document"], actions: "May be physiologic in athletes. Document associated symptoms such as dizziness or weakness." },
            tachypnea: { symptoms: "Respiratory rate >20/min", meds: ["Ref: Supplemental O2 if SpO2 <94%", "Ref: Anxiety reduction techniques"], actions: "Assess for underlying causes such as anxiety, pain, or infection, and document oxygen saturation if available." },
            hypoxia: { symptoms: "SpO2 <94% (if measured)", meds: ["Ref: Oxygen therapy per protocol"], actions: "Note head-of-bed position and airway patency, and document the SpO2 trend." }
        };

        function trackUsageSafe(feature, action, meta = {}, options = {}) {
            // OPTIMIZATION: Safe fallback in case trackUsageEvent is undefined
            if (typeof window.trackUsageEvent === 'function') {
                window.trackUsageEvent(feature, action, meta, options);
            }
        }

        function requestTelemetryFlush() {
            if (navigator.onLine && typeof window.flushUsageEvents === 'function') {
                void window.flushUsageEvents();
            }
        }

        function liveAnalyze() {
            // The interpretation itself lives in assets/vitals-engine.js (shared with v3).
            const value = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
            const out = window.NursePathVitals.analyze({
                sys: value('sys'), dia: value('dia'), temp: value('temp'), hr: value('hr'), rr: value('rr'),
                age: value('age'), pregnancies: value('pregnancies'),
                pregnant: value('pregnant') || 'no', conditions: value('conditions') || 'none', sex: value('sex') || ''
            });
            const box = document.getElementById('dx-box');
            const badge = document.getElementById('status-badge');

            if (!out.ok) {
                box.innerHTML = `<div class="flex flex-col items-center space-y-2">
                    <svg class="inline text-3xl text-slate-600 opacity-50" width="1.3em" height="1.3em" viewBox="0 0 24 24" fill="currentColor"><path d="M3 3v18h18"/></svg>
                    <p class="text-sm text-slate-500">Enter all vital signs to generate the findings.</p>
                </div>`;
                box.className = 'p-6 bg-slate-900/70 rounded-xl border border-slate-700 min-h-[120px] flex items-center justify-center text-slate-500 italic text-center';
                badge.innerText = 'Enter Vitals';
                badge.className = 'px-4 py-2 rounded-full text-xs font-mono font-bold';
                badge.classList.remove('is-result');
                return { ok: false, reason: out.reason };
            }

            const result = Object.assign({ container: box }, out.result);
            const priority = result.priority;
            if (typeof window.renderInterpretation === 'function') window.renderInterpretation(result);

            badge.innerText = (priority.icon ? priority.icon + ' ' : '') + priority.text;
            badge.className = 'px-4 py-2 rounded-full text-xs font-bold font-mono is-result';

            const learnWrap = document.getElementById('vitals-learn');
            const learnMeaning = document.getElementById('vitals-learn-meaning');
            const learnHow = document.getElementById('vitals-learn-how');
            if (learnWrap) learnWrap.style.display = 'grid';
            if (learnMeaning) learnMeaning.textContent = 'Priority ' + priority.text + '. Lead finding: ' + result.lead;
            if (learnHow) learnHow.textContent = result.howDerived;

            return out.summary;
        }

        // Manual trigger for the same live analysis output, while keeping analytics behavior unchanged.
        function simulateVitalSigns() {
            const status = document.getElementById('vitals-record-status');

            // OPTIMIZATION: Track feature_open if not already tracked
            if (!hasTrackedVitalsOpen) {
                hasTrackedVitalsOpen = true;
                trackUsageSafe('vitals', 'feature_open', {
                    trigger: 'simulate_button'
                }, { minIntervalMs: 5000, rateKey: 'vitals_feature_open' });
            }

            const summary = liveAnalyze();
            if (!summary || !summary.ok) {
                if (status) status.textContent = 'Enter the required vital signs first, then tap Analyze Vital Signs.';
                trackUsageSafe('vitals', 'error_shown', { reason: 'simulate_missing_required_inputs' }, { minIntervalMs: 2000, rateKey: 'simulate_missing_required_inputs' });
                return;
            }

            // OPTIMIZATION: Track button-triggered result_generated with source distinction
            trackUsageSafe('vitals', 'result_generated', {
                source: 'simulate_button',
                priority: summary.priority,
                findings_count: summary.findings_count,
                recommendation_count: summary.recommendation_count,
                has_comorbidity: summary.has_comorbidity,
                pregnant: summary.pregnant
            }, { minIntervalMs: 250, rateKey: `simulate_btn_${Date.now()}` });

            trackUsageSafe('vitals', 'feature_use', {
                action: 'simulate_button_pressed'
            }, { minIntervalMs: 250, rateKey: `simulate_press_${Date.now()}` });

            if (status) {
                status.textContent = '';
            }

            requestTelemetryFlush();
        }

        // ============= TAB SWITCHING FUNCTION =============
        function setMobileNavLevel(level) {
            const bar = document.getElementById('npTabbar');
            if (!bar) return;
            const next = level === 'references' ? 'references' : 'main';
            if (bar.dataset.level === next) return;
            bar.dataset.level = next;
            bar.querySelectorAll('[data-nav-level]').forEach((group) => {
                group.hidden = group.getAttribute('data-nav-level') !== next;
                if (!group.hidden && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && group.animate) {
                    group.getAnimations().forEach((animation) => animation.cancel());
                    group.animate([
                        { opacity: 0, transform: next === 'references' ? 'translateX(100%)' : 'translateX(-100%)' },
                        { opacity: 1, transform: 'translateX(0)' }
                    ], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' });
                }
            });
        }

        function syncMobileNavigation(tab) {
            setMobileNavLevel(['labs', 'abbrev', 'sizes'].includes(tab) ? 'references' : 'main');
        }

        function switchMainTab(tab, opts) {
            syncMobileNavigation(tab);
            const skipHistory = !!(opts && opts.skipHistory);
            trackUsageSafe('navigation', 'feature_open', { tab }, { minIntervalMs: 700, rateKey: `tab_${tab}` });

            // Hide all tab contents
            document.getElementById('content-tools').classList.add('hidden');
            document.getElementById('content-otc').classList.add('hidden');
            const contentLabs = document.getElementById('content-labs');
            if (contentLabs) contentLabs.classList.add('hidden');
            const contentAbbrev = document.getElementById('content-abbrev');
            if (contentAbbrev) contentAbbrev.classList.add('hidden');
            const contentSizes = document.getElementById('content-sizes');
            if (contentSizes) contentSizes.classList.add('hidden');
            const contentIv = document.getElementById('content-iv');
            if (contentIv) contentIv.classList.add('hidden');
            
            // Remove active state from all tab buttons
            document.getElementById('tab-tools').classList.remove('active', 'bg-cyan-900/50', 'border-cyan-500/50', 'text-cyan-400');
            document.getElementById('tab-tools').classList.add('bg-slate-800', 'border-slate-700', 'text-slate-300');
            document.getElementById('tab-otc').classList.remove('active', 'bg-amber-900/50', 'border-amber-500/50', 'text-amber-400');
            document.getElementById('tab-otc').classList.add('bg-slate-800', 'border-slate-700', 'text-slate-300');
            const tabLabs = document.getElementById('tab-labs');
            if (tabLabs) {
                tabLabs.classList.remove('active', 'text-emerald-400');
                tabLabs.classList.add('bg-slate-800', 'border-slate-700', 'text-slate-300');
            }
            const tabAbbrev = document.getElementById('tab-abbrev');
            if (tabAbbrev) {
                tabAbbrev.classList.remove('active', 'text-violet-300');
                tabAbbrev.classList.add('bg-slate-800', 'border-slate-700', 'text-slate-300');
            }
            const tabSizes = document.getElementById('tab-sizes');
            if (tabSizes) {
                tabSizes.classList.remove('active', 'text-sky-300');
                tabSizes.classList.add('bg-slate-800', 'border-slate-700', 'text-slate-300');
            }
            const tabIv = document.getElementById('tab-iv');
            if (tabIv) {
                tabIv.classList.remove('active', 'text-orange-300');
                tabIv.classList.add('bg-slate-800', 'border-slate-700', 'text-slate-300');
            }
            
            // Show selected tab content and activate button
            if (tab === 'tools') {
                document.getElementById('content-tools').classList.remove('hidden');
                document.getElementById('tab-tools').classList.remove('bg-slate-800', 'border-slate-700', 'text-slate-300');
                document.getElementById('tab-tools').classList.add('active', 'bg-cyan-900/50', 'border-cyan-500/50', 'text-cyan-400');
                if (typeof backToToolsHub === 'function') backToToolsHub({ skipHistory: true });
                if (!skipHistory) pushNursePathState({ view: 'hub', tab: 'tools' });
            } else if (tab === 'otc') {
                document.getElementById('content-otc').classList.remove('hidden');
                document.getElementById('tab-otc').classList.remove('bg-slate-800', 'border-slate-700', 'text-slate-300');
                document.getElementById('tab-otc').classList.add('active', 'bg-amber-900/50', 'border-amber-500/50', 'text-amber-400');
                // Reset to initial preview count and re-render OTC list when switching to tab
                if (typeof hideOTCDetail === 'function') hideOTCDetail({ skipHistory: true });
                otcVisibleCount = OTC_INCREMENT;
                renderOtcChips();
                renderOTCList(otcSearch ? otcSearch.value : '');
                if (!skipHistory) pushNursePathState({ view: 'otc', tab: 'otc' });
            } else if (tab === 'iv') {
                if (contentIv) contentIv.classList.remove('hidden');
                if (tabIv) {
                    tabIv.classList.remove('bg-slate-800', 'border-slate-700', 'text-slate-300');
                    tabIv.classList.add('active', 'text-orange-300');
                }
                if (typeof hideIVDetail === 'function') hideIVDetail({ skipHistory: true });
                if (typeof renderIVList === 'function') renderIVList(document.getElementById('iv-search') ? document.getElementById('iv-search').value : '');
                if (!skipHistory) pushNursePathState({ view: 'iv', tab: 'iv' });
            } else if (tab === 'labs') {
                if (contentLabs) contentLabs.classList.remove('hidden');
                if (tabLabs) {
                    tabLabs.classList.remove('bg-slate-800', 'border-slate-700', 'text-slate-300');
                    tabLabs.classList.add('active', 'text-emerald-400');
                }
                if (typeof resetLabView === 'function') resetLabView();
                else if (typeof initLabRanges === 'function') initLabRanges();
                if (!skipHistory) pushNursePathState({ view: 'labs', tab: 'labs' });
            } else if (tab === 'abbrev') {
                if (contentAbbrev) contentAbbrev.classList.remove('hidden');
                if (tabAbbrev) {
                    tabAbbrev.classList.remove('bg-slate-800', 'border-slate-700', 'text-slate-300');
                    tabAbbrev.classList.add('active', 'text-violet-300');
                }
                if (typeof resetAbbrevView === 'function') resetAbbrevView();
                else if (typeof initAbbreviations === 'function') initAbbreviations();
                if (!skipHistory) pushNursePathState({ view: 'abbrev', tab: 'abbrev' });
            } else if (tab === 'sizes') {
                if (contentSizes) contentSizes.classList.remove('hidden');
                if (tabSizes) {
                    tabSizes.classList.remove('bg-slate-800', 'border-slate-700', 'text-slate-300');
                    tabSizes.classList.add('active', 'text-sky-300');
                }
                if (typeof resetSizeView === 'function') resetSizeView();
                else if (typeof initSizes === 'function') initSizes();
                if (!skipHistory) pushNursePathState({ view: 'sizes', tab: 'sizes' });
            }
            
            document.querySelectorAll('.np-tabbar-link').forEach((el) => {
                const active = el.getAttribute('data-tab') === tab ||
                    (el.getAttribute('data-nav-action') === 'references' && ['labs', 'abbrev', 'sizes'].includes(tab));
                el.classList.toggle('is-active', active);
                if (el.hasAttribute('data-tab')) {
                    if (active) el.setAttribute('aria-current', 'page');
                    else el.removeAttribute('aria-current');
                }
            });
            if (typeof window.closeNursePathSettings === 'function') window.closeNursePathSettings();

            // Scroll to top of content
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        // ============= AOG & EDD CALCULATOR =============

        const CLINICAL_TOOL_PANELS = {
            vitals: 'tool-panel-vitals',
            iv: 'tool-panel-iv',
            bmi: 'tool-panel-bmi',
            aog: 'tool-panel-aog',
            peds: 'tool-panel-peds',
            apgar: 'tool-panel-apgar',
            gcs: 'tool-panel-gcs',
            braden: 'tool-panel-braden',
            ron: 'tool-panel-ron'
        };

        // Phone/system Back should return to hub/list instead of leaving the PWA.
        function pushNursePathState(state) {
            try {
                const next = Object.assign({ np: 1 }, state || {});
                const cur = window.history.state;
                if (
                    cur &&
                    cur.np === 1 &&
                    cur.view === next.view &&
                    cur.tab === next.tab &&
                    cur.toolId === next.toolId &&
                    cur.otcId === next.otcId &&
                    cur.labId === next.labId &&
                    cur.abbrevId === next.abbrevId &&
                    cur.sizeId === next.sizeId &&
                    cur.ivId === next.ivId &&
                    cur.overlay === next.overlay
                ) {
                    return;
                }
                window.history.pushState(next, '');
            } catch (e) { /* ignore */ }
        }

        function replaceNursePathState(state) {
            try {
                window.history.replaceState(Object.assign({ np: 1 }, state || {}), '');
            } catch (e) { /* ignore */ }
        }

        function clearMainTabButtons() {
            const tabTools = document.getElementById('tab-tools');
            const tabOtc = document.getElementById('tab-otc');
            const tabLabs = document.getElementById('tab-labs');
            if (tabTools) {
                tabTools.classList.remove('active', 'bg-cyan-900/50', 'border-cyan-500/50', 'text-cyan-400');
                tabTools.classList.add('bg-slate-800', 'border-slate-700', 'text-slate-300');
            }
            if (tabOtc) {
                tabOtc.classList.remove('active', 'bg-amber-900/50', 'border-amber-500/50', 'text-amber-400');
                tabOtc.classList.add('bg-slate-800', 'border-slate-700', 'text-slate-300');
            }
            if (tabLabs) {
                tabLabs.classList.remove('active', 'text-emerald-400');
                tabLabs.classList.add('bg-slate-800', 'border-slate-700', 'text-slate-300');
            }
            const tabAbbrev = document.getElementById('tab-abbrev');
            const tabSizes = document.getElementById('tab-sizes');
            if (tabAbbrev) {
                tabAbbrev.classList.remove('active', 'text-violet-300');
                tabAbbrev.classList.add('bg-slate-800', 'border-slate-700', 'text-slate-300');
            }
            if (tabSizes) {
                tabSizes.classList.remove('active', 'text-sky-300');
                tabSizes.classList.add('bg-slate-800', 'border-slate-700', 'text-slate-300');
            }
            const tabIvClear = document.getElementById('tab-iv');
            if (tabIvClear) {
                tabIvClear.classList.remove('active', 'text-orange-300');
                tabIvClear.classList.add('bg-slate-800', 'border-slate-700', 'text-slate-300');
            }
        }

        function hideAllMainTabs() {
            const tools = document.getElementById('content-tools');
            const otc = document.getElementById('content-otc');
            const labs = document.getElementById('content-labs');
            if (tools) tools.classList.add('hidden');
            if (otc) otc.classList.add('hidden');
            if (labs) labs.classList.add('hidden');
            const abbrev = document.getElementById('content-abbrev');
            const sizes = document.getElementById('content-sizes');
            if (abbrev) abbrev.classList.add('hidden');
            if (sizes) sizes.classList.add('hidden');
            const iv = document.getElementById('content-iv');
            if (iv) iv.classList.add('hidden');
        }

        function ensureIvTabVisible() {
            hideAllMainTabs();
            clearMainTabButtons();
            const iv = document.getElementById('content-iv');
            const tabIv = document.getElementById('tab-iv');
            if (iv) iv.classList.remove('hidden');
            if (tabIv) {
                tabIv.classList.remove('bg-slate-800', 'border-slate-700', 'text-slate-300');
                tabIv.classList.add('active', 'text-orange-300');
            }
        }

        function ensureToolsTabVisible() {
            hideAllMainTabs();
            clearMainTabButtons();
            const tools = document.getElementById('content-tools');
            const tabTools = document.getElementById('tab-tools');
            if (tools) tools.classList.remove('hidden');
            if (tabTools) {
                tabTools.classList.remove('bg-slate-800', 'border-slate-700', 'text-slate-300');
                tabTools.classList.add('active', 'bg-cyan-900/50', 'border-cyan-500/50', 'text-cyan-400');
            }
        }

        function ensureOtcTabVisible() {
            hideAllMainTabs();
            clearMainTabButtons();
            const otc = document.getElementById('content-otc');
            const tabOtc = document.getElementById('tab-otc');
            if (otc) otc.classList.remove('hidden');
            if (tabOtc) {
                tabOtc.classList.remove('bg-slate-800', 'border-slate-700', 'text-slate-300');
                tabOtc.classList.add('active', 'bg-amber-900/50', 'border-amber-500/50', 'text-amber-400');
            }
        }

        function ensureLabsTabVisible() {
            hideAllMainTabs();
            clearMainTabButtons();
            const labs = document.getElementById('content-labs');
            const tabLabs = document.getElementById('tab-labs');
            if (labs) labs.classList.remove('hidden');
            if (tabLabs) {
                tabLabs.classList.remove('bg-slate-800', 'border-slate-700', 'text-slate-300');
                tabLabs.classList.add('active', 'text-emerald-400');
            }
        }

        function ensureAbbrevTabVisible() {
            hideAllMainTabs();
            clearMainTabButtons();
            const pane = document.getElementById('content-abbrev');
            const tab = document.getElementById('tab-abbrev');
            if (pane) pane.classList.remove('hidden');
            if (tab) {
                tab.classList.remove('bg-slate-800', 'border-slate-700', 'text-slate-300');
                tab.classList.add('active', 'text-violet-300');
            }
        }

        function ensureSizesTabVisible() {
            hideAllMainTabs();
            clearMainTabButtons();
            const pane = document.getElementById('content-sizes');
            const tab = document.getElementById('tab-sizes');
            if (pane) pane.classList.remove('hidden');
            if (tab) {
                tab.classList.remove('bg-slate-800', 'border-slate-700', 'text-slate-300');
                tab.classList.add('active', 'text-sky-300');
            }
        }

        let currentClinicalToolId = null;
        const HUB_MODE_KEY = 'np_hub_mode_v1';
        let currentHubMode = 'duty';
        let currentStudyToolId = null;
        let currentStudyTab = 'lesson';
        let studyQuizState = null;

        function escapeGuideHtml(str) {
            return String(str || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function readHubMode() {
            try {
                return localStorage.getItem(HUB_MODE_KEY) === 'study' ? 'study' : 'duty';
            } catch (e) {
                return 'duty';
            }
        }

        function persistHubMode(mode) {
            try {
                localStorage.setItem(HUB_MODE_KEY, mode);
            } catch (e) { /* ignore */ }
        }

        function applyHubMode(mode, opts) {
            const next = mode === 'study' ? 'study' : 'duty';
            currentHubMode = next;
            const hub = document.getElementById('tools-hub');
            if (hub) hub.setAttribute('data-hub-mode', next);
            const dutyBtn = document.getElementById('hubDutyBtn');
            const studyBtn = document.getElementById('hubStudyBtn');
            if (dutyBtn) dutyBtn.classList.toggle('is-active', next === 'duty');
            if (studyBtn) studyBtn.classList.toggle('is-active', next === 'study');
            if (dutyBtn) dutyBtn.setAttribute('aria-pressed', String(next === 'duty'));
            if (studyBtn) studyBtn.setAttribute('aria-pressed', String(next === 'study'));
            const title = document.getElementById('toolsHubTitle');
            const blurb = document.getElementById('toolsHubBlurb');
            if (title) title.textContent = next === 'study' ? 'Lessons' : 'Ward';
            if (blurb) {
                blurb.textContent = next === 'study'
                    ? 'Explore concepts, lessons, and practice questions.'
                    : 'Vitals, drip rate, and dosing. Scores sit below.';
            }
            document.querySelectorAll('.tool-hub-desc').forEach((el) => {
                const duty = el.getAttribute('data-duty-desc');
                const study = el.getAttribute('data-study-desc');
                if (next === 'study' && study) el.textContent = study;
                else if (duty) el.textContent = duty;
            });
            if (!(opts && opts.silent)) {
                persistHubMode(next);
                trackUsageSafe('navigation', 'feature_use', { hub_mode: next }, { minIntervalMs: 500, rateKey: `hub_mode_${next}` });
            }
        }

        function setHubMode(mode) {
            applyHubMode(mode);
        }

        function openHubTool(toolId) {
            if (currentHubMode === 'study') openStudyTool(toolId);
            else openClinicalTool(toolId);
        }

        function setToolChrome(active, vitalsOpen) {
            document.documentElement.classList.toggle('np-tool-active', !!active);
            document.documentElement.classList.toggle('np-vitals-open', !!vitalsOpen);
        }

        function syncVitalsObFields() {
            const wrap = document.getElementById('vitals-ob-fields');
            const sexEl = document.getElementById('sex');
            const ageEl = document.getElementById('age');
            const pregCount = document.getElementById('pregnancies');
            const pregnant = document.getElementById('pregnant');
            if (!wrap || !sexEl || !ageEl) return;
            const age = parseInt(ageEl.value, 10);
            const show = sexEl.value === 'female' && Number.isFinite(age) && age >= 12 && age <= 55;
            wrap.classList.toggle('hidden', !show);
            if (!show) {
                if (pregCount) pregCount.value = '';
                if (pregnant) pregnant.value = 'no';
            }
        }
        window.syncVitalsObFields = syncVitalsObFields;

        function openClinicalTool(toolId, opts) {
            const hub = document.getElementById('tools-hub');
            const detail = document.getElementById('tools-detail');
            const study = document.getElementById('study-detail');
            if (!hub || !detail) return;
            currentClinicalToolId = toolId;
            currentStudyToolId = null;
            hub.classList.add('hidden');
            if (study) study.classList.add('hidden');
            detail.classList.remove('hidden');
            setToolChrome(true, toolId === 'vitals');
            Object.values(CLINICAL_TOOL_PANELS).forEach((id) => {
                const el = document.getElementById(id);
                if (el) el.classList.remove('is-active');
            });
            const panelId = CLINICAL_TOOL_PANELS[toolId];
            const panel = panelId ? document.getElementById(panelId) : null;
            if (panel) panel.classList.add('is-active');
            if (toolId === 'vitals') syncVitalsObFields();
            trackUsageSafe('navigation', 'feature_open', { tool: toolId, hub_mode: 'duty' }, { minIntervalMs: 700, rateKey: `tool_${toolId}` });
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (toolId === 'apgar') initApgarInputs();
            if (toolId === 'braden') initBradenInputs();
            if (toolId === 'gcs') initGcsInputs();
            if (toolId === 'ron') initRuleOfNines();
            if (!(opts && opts.skipHistory)) {
                pushNursePathState({ view: 'duty', tab: 'tools', toolId: toolId });
            }
        }

        function renderStudyLesson(toolId) {
            const panel = document.getElementById('studyPanelLesson');
            const content = window.NursePathToolContent;
            const sections = content ? content.getLessonSections(toolId) : [];
            if (!panel) return;
            if (!sections.length) {
                panel.innerHTML = '<p class="study-lesson-body">Lesson coming soon for this topic.</p>';
                return;
            }
            panel.innerHTML = sections.map((section) => {
                const heading = escapeGuideHtml(section.heading || '');
                const body = escapeGuideHtml(section.body || '');
                let bodyHtml;
                if (section.type === 'formula') bodyHtml = `<div class="study-lesson-formula">${body}</div>`;
                else if (section.type === 'example') bodyHtml = `<div class="study-lesson-example">${body}</div>`;
                else bodyHtml = `<div class="study-lesson-body">${body}</div>`;
                return `<section class="study-lesson-section"><h3>${heading}</h3>${bodyHtml}</section>`;
            }).join('');
        }

        function startStudyQuiz(toolId) {
            const drills = window.NursePathStudyDrills;
            const quiz = drills && drills.getQuiz(toolId);
            const questions = quiz && quiz.questions ? quiz.questions.slice() : [];
            studyQuizState = {
                toolId: toolId,
                questions: questions,
                index: 0,
                score: 0,
                answered: false,
                finished: false
            };
            renderStudyQuiz();
        }

        function renderStudyQuiz() {
            const panel = document.getElementById('studyPanelQuiz');
            if (!panel || !studyQuizState) return;
            const { questions, index, finished, score } = studyQuizState;
            if (!questions.length) {
                panel.innerHTML = '<p class="study-quiz-prompt">Quiz coming soon for this topic.</p>';
                return;
            }
            if (finished) {
                const drills = window.NursePathStudyDrills;
                const stats = drills ? drills.getToolStats(studyQuizState.toolId) : {};
                panel.innerHTML = `
                    <div class="study-quiz-summary">
                        <p>Quiz complete</p>
                        <div class="score">${score} / ${questions.length}</div>
                        <p>Best on this device: ${stats.bestScore || score}/${questions.length} · Attempts: ${stats.attempts || 1}</p>
                        <div class="study-quiz-nav">
                            <button type="button" class="primary" onclick="retakeStudyQuiz()">Retake quiz</button>
                            <button type="button" onclick="setStudyTab('lesson')">Back to lesson</button>
                        </div>
                    </div>`;
                return;
            }
            const q = questions[index];
            const choices = (q.choices || []).map((label, idx) => {
                return `<button type="button" class="study-quiz-choice" data-idx="${idx}" onclick="submitStudyQuizAnswer(${idx})">${escapeGuideHtml(label)}</button>`;
            }).join('');
            panel.innerHTML = `
                <div class="study-quiz-progress">Question <em>${index + 1}</em> of ${questions.length}</div>
                <p class="study-quiz-prompt">${escapeGuideHtml(q.prompt)}</p>
                <div class="study-quiz-choices">${choices}</div>
                <div class="study-quiz-feedback" id="studyQuizFeedback"></div>
                <div class="study-quiz-nav" id="studyQuizNav" style="display:none;">
                    <button type="button" class="primary" id="studyQuizNextBtn" onclick="advanceStudyQuiz()">Next</button>
                </div>`;
        }

        function submitStudyQuizAnswer(choiceIndex) {
            if (!studyQuizState || studyQuizState.answered || studyQuizState.finished) return;
            const q = studyQuizState.questions[studyQuizState.index];
            if (!q) return;
            studyQuizState.answered = true;
            const isCorrect = Number(choiceIndex) === Number(q.correctIndex);
            if (isCorrect) studyQuizState.score += 1;
            const panel = document.getElementById('studyPanelQuiz');
            const feedback = document.getElementById('studyQuizFeedback');
            const nav = document.getElementById('studyQuizNav');
            const nextBtn = document.getElementById('studyQuizNextBtn');
            if (panel) {
                panel.querySelectorAll('.study-quiz-choice').forEach((btn) => {
                    const idx = Number(btn.getAttribute('data-idx'));
                    btn.disabled = true;
                    if (idx === q.correctIndex) btn.classList.add('is-correct');
                    else if (idx === Number(choiceIndex) && !isCorrect) btn.classList.add('is-wrong');
                });
            }
            if (feedback) {
                feedback.className = `study-quiz-feedback open ${isCorrect ? 'is-correct' : 'is-wrong'}`;
                feedback.innerHTML = `<strong>${isCorrect ? 'Correct' : 'Not quite'}</strong> ${escapeGuideHtml(q.explain || '')}`;
            }
            if (nav) nav.style.display = 'flex';
            if (nextBtn) {
                const last = studyQuizState.index >= studyQuizState.questions.length - 1;
                nextBtn.textContent = last ? 'See results' : 'Next question';
            }
            trackUsageSafe('study_quiz', 'feature_use', {
                tool: studyQuizState.toolId,
                q: studyQuizState.index,
                correct: isCorrect
            }, { minIntervalMs: 300, rateKey: `quiz_q_${studyQuizState.toolId}_${studyQuizState.index}` });
        }

        function advanceStudyQuiz() {
            if (!studyQuizState || !studyQuizState.answered) return;
            if (studyQuizState.index >= studyQuizState.questions.length - 1) {
                studyQuizState.finished = true;
                const drills = window.NursePathStudyDrills;
                if (drills) {
                    drills.recordQuizResult(studyQuizState.toolId, studyQuizState.score, studyQuizState.questions.length);
                }
                trackUsageSafe('study_quiz', 'result_generated', {
                    tool: studyQuizState.toolId,
                    score: studyQuizState.score,
                    total: studyQuizState.questions.length
                }, { minIntervalMs: 400, rateKey: `quiz_done_${studyQuizState.toolId}` });
                renderStudyQuiz();
                return;
            }
            studyQuizState.index += 1;
            studyQuizState.answered = false;
            renderStudyQuiz();
        }

        function retakeStudyQuiz() {
            if (!currentStudyToolId) return;
            startStudyQuiz(currentStudyToolId);
        }

        function setStudyTab(tab) {
            currentStudyTab = tab === 'quiz' ? 'quiz' : 'lesson';
            const lessonBtn = document.getElementById('studyTabLesson');
            const quizBtn = document.getElementById('studyTabQuiz');
            const lessonPanel = document.getElementById('studyPanelLesson');
            const quizPanel = document.getElementById('studyPanelQuiz');
            if (lessonBtn) lessonBtn.classList.toggle('is-active', currentStudyTab === 'lesson');
            if (quizBtn) quizBtn.classList.toggle('is-active', currentStudyTab === 'quiz');
            if (lessonPanel) lessonPanel.classList.toggle('is-active', currentStudyTab === 'lesson');
            if (quizPanel) quizPanel.classList.toggle('is-active', currentStudyTab === 'quiz');
            if (currentStudyTab === 'quiz' && currentStudyToolId) {
                if (!studyQuizState || studyQuizState.toolId !== currentStudyToolId) {
                    startStudyQuiz(currentStudyToolId);
                }
            }
        }

        function openStudyTool(toolId, opts) {
            const hub = document.getElementById('tools-hub');
            const detail = document.getElementById('tools-detail');
            const study = document.getElementById('study-detail');
            if (!hub || !study) return;
            currentStudyToolId = toolId;
            currentClinicalToolId = toolId;
            hub.classList.add('hidden');
            if (detail) detail.classList.add('hidden');
            study.classList.remove('hidden');
            setToolChrome(true, false);
            const content = window.NursePathToolContent;
            const tool = content && content.getTool(toolId);
            const titleEl = document.getElementById('studyClassTitle');
            const subEl = document.getElementById('studyClassSubtitle');
            if (titleEl) titleEl.textContent = (tool && tool.title) || 'Study';
            if (subEl) subEl.textContent = (tool && tool.subtitle) || 'Lesson and quiz';
            renderStudyLesson(toolId);
            studyQuizState = null;
            setStudyTab('lesson');
            trackUsageSafe('navigation', 'feature_open', { tool: toolId, hub_mode: 'study' }, { minIntervalMs: 700, rateKey: `study_${toolId}` });
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (!(opts && opts.skipHistory)) {
                pushNursePathState({ view: 'study', tab: 'tools', toolId: toolId });
            }
        }

        function backToToolsHub(opts) {
            const hub = document.getElementById('tools-hub');
            const detail = document.getElementById('tools-detail');
            const study = document.getElementById('study-detail');
            currentClinicalToolId = null;
            currentStudyToolId = null;
            studyQuizState = null;
            closeToolGuide({ skipHistory: true });
            setToolChrome(false, false);
            if (hub) hub.classList.remove('hidden');
            if (detail) detail.classList.add('hidden');
            if (study) study.classList.add('hidden');
            Object.values(CLINICAL_TOOL_PANELS).forEach((id) => {
                const el = document.getElementById(id);
                if (el) el.classList.remove('is-active');
            });
            if (!(opts && opts.skipHistory)) {
                const cur = window.history.state;
                if (cur && cur.np === 1 && (cur.view === 'duty' || cur.view === 'study' || cur.overlay)) {
                    window.history.back();
                    return;
                }
                replaceNursePathState({ view: 'hub', tab: 'tools' });
            }
        }

        // Sections carry an explicit type so the Guide and the lesson render alike.
        function renderGuideSection(section) {
            const heading = (section && section.heading) || '';
            const body = (section && section.body) || '';
            const type = (section && section.type) || '';
            let bodyHtml;
            if (type === 'example') {
                bodyHtml = `<div class="tool-guide-example">${escapeGuideHtml(body)}</div>`;
            } else if (type === 'caveat') {
                bodyHtml = `<div class="tool-guide-caveat">${escapeGuideHtml(body)}</div>`;
            } else if (type === 'formula') {
                bodyHtml = `<div class="tool-guide-formula">${escapeGuideHtml(body)}</div>`;
            } else {
                bodyHtml = `<p>${escapeGuideHtml(body)}</p>`;
            }
            return `<section class="tool-guide-section"><h4>${escapeGuideHtml(heading)}</h4>${bodyHtml}</section>`;
        }

        function openToolGuide(opts) {
            const content = window.NursePathToolContent;
            const overlay = document.getElementById('toolGuideOverlay');
            const titleEl = document.getElementById('toolGuideTitle');
            const bodyEl = document.getElementById('toolGuideBody');
            if (!overlay || !titleEl || !bodyEl) return;
            const tool = content && currentClinicalToolId ? content.getTool(currentClinicalToolId) : null;
            if (!tool) {
                titleEl.textContent = 'Guide unavailable';
                bodyEl.innerHTML = '<section class="tool-guide-section"><p>No guide is available for this tool yet.</p></section>';
            } else {
                titleEl.textContent = `${tool.title}: pocket guide`;
                bodyEl.innerHTML = content.getPocketSections(currentClinicalToolId).map(renderGuideSection).join('');
            }
            overlay.classList.add('open');
            document.body.style.overflow = 'hidden';
            trackUsageSafe('navigation', 'feature_open', { tool: currentClinicalToolId, view: 'guide' }, { minIntervalMs: 700, rateKey: `guide_${currentClinicalToolId || 'none'}` });
            if (!(opts && opts.skipHistory)) {
                pushNursePathState({
                    view: currentStudyToolId ? 'study' : 'duty',
                    tab: 'tools',
                    toolId: currentClinicalToolId,
                    overlay: 'guide'
                });
            }
        }

        function closeToolGuide(opts) {
            const overlay = document.getElementById('toolGuideOverlay');
            if (overlay) overlay.classList.remove('open');
            document.body.style.overflow = '';
            if (!(opts && opts.skipHistory)) {
                const cur = window.history.state;
                if (cur && cur.np === 1 && cur.overlay === 'guide') {
                    window.history.back();
                }
            }
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeToolGuide();
            }
        });

        window.addEventListener('popstate', (event) => {
            // Prefer the popped entry's state; history.state can lag behind it.
            const state = event && 'state' in event ? event.state : window.history.state;
            const guideEl = document.getElementById('toolGuideOverlay');
            if (guideEl) guideEl.classList.remove('open');
            document.body.style.overflow = '';

            if (!state || state.np !== 1 || state.view === 'hub' || !state.view) {
                ensureToolsTabVisible();
                backToToolsHub({ skipHistory: true });
                return;
            }

            if (state.view === 'otc' || state.view === 'otc-detail') {
                ensureOtcTabVisible();
                if (state.view === 'otc-detail' && state.otcId && Array.isArray(window.otcDatabase)) {
                    const item = window.otcDatabase.find((med) => med && med.id === state.otcId);
                    if (item && typeof showOTCDetail === 'function') {
                        showOTCDetail(item, { skipHistory: true });
                        return;
                    }
                }
                if (typeof hideOTCDetail === 'function') hideOTCDetail({ skipHistory: true });
                return;
            }

            if (state.view === 'iv' || state.view === 'iv-detail') {
                ensureIvTabVisible();
                if (state.view === 'iv-detail' && state.ivId && window.NursePathIV) {
                    const item = window.NursePathIV.find(state.ivId);
                    if (item && typeof showIVDetail === 'function') {
                        showIVDetail(item, { skipHistory: true });
                        return;
                    }
                }
                if (typeof hideIVDetail === 'function') hideIVDetail({ skipHistory: true });
                if (typeof renderIVList === 'function') {
                    const search = document.getElementById('iv-search');
                    renderIVList(search ? search.value : '');
                }
                return;
            }

            if (state.view === 'labs' || state.view === 'labs-detail') {
                ensureLabsTabVisible();
                if (state.view === 'labs-detail' && state.labId && Array.isArray(window.labDatabase)) {
                    const item = window.labDatabase.find((lab) => lab && lab.id === state.labId);
                    if (item && typeof showLabDetail === 'function') {
                        showLabDetail(item, { skipHistory: true });
                        return;
                    }
                }
                if (typeof hideLabDetail === 'function') hideLabDetail({ skipHistory: true });
                return;
            }

            if (state.view === 'abbrev' || state.view === 'abbrev-detail') {
                ensureAbbrevTabVisible();
                if (typeof hideAbbrevDetail === 'function') hideAbbrevDetail({ skipHistory: true });
                return;
            }

            if (state.view === 'sizes' || state.view === 'sizes-detail') {
                ensureSizesTabVisible();
                if (state.view === 'sizes-detail' && state.sizeId && Array.isArray(window.sizeDatabase)) {
                    const item = window.sizeDatabase.find((row) => row && row.id === state.sizeId);
                    if (item && typeof showSizeDetail === 'function') {
                        showSizeDetail(item, { skipHistory: true });
                        return;
                    }
                }
                if (typeof hideSizeDetail === 'function') hideSizeDetail({ skipHistory: true });
                return;
            }

            ensureToolsTabVisible();
            if (state.view === 'study' && state.toolId) {
                openStudyTool(state.toolId, { skipHistory: true });
            } else if (state.view === 'duty' && state.toolId) {
                openClinicalTool(state.toolId, { skipHistory: true });
            } else {
                backToToolsHub({ skipHistory: true });
            }

            if (state.overlay === 'guide') {
                openToolGuide({ skipHistory: true });
            }
        });

        // Seed history so the first in-app Back has a hub state to land on.
        try { window.history.scrollRestoration = 'manual'; } catch (e) { /* ignore */ }
        replaceNursePathState({ view: 'hub', tab: 'tools' });

        // Restore hub mode on load
        applyHubMode(readHubMode(), { silent: true });

        function calcPediatricDose() {
            const calc = window.NursePathCalculators;
            if (!calc) return;
            const result = calc.pediatricDose({
                weightKg: document.getElementById('peds-weight').value,
                ageYears: document.getElementById('peds-age').value,
                mgPerKg: document.getElementById('peds-mgkg').value,
                adultDoseMg: document.getElementById('peds-adult').value,
                maxDoseMg: document.getElementById('peds-max').value
            });
            document.getElementById('peds-weight-result').textContent = result.weightBasedMg != null ? `${result.weightBasedMg} mg` : '--';
            document.getElementById('peds-clarks-result').textContent = result.clarksMg != null ? `${result.clarksMg} mg` : '--';
            document.getElementById('peds-youngs-result').textContent = result.youngsMg != null ? `${result.youngsMg} mg` : '--';
            document.getElementById('peds-notes').textContent = (result.notes || []).join(' ');
            const pedsMeaning = document.getElementById('peds-learn-meaning');
            if (pedsMeaning) {
                if (result.weightBasedMg != null) {
                    pedsMeaning.textContent = `Prefer mg/kg for practice (${result.weightBasedMg} mg). Clark/Young are exam-style cross-checks.`;
                } else {
                    pedsMeaning.textContent = 'Enter weight + mg/kg (and adult dose for Clark/Young).';
                }
            }
            trackUsageSafe('peds_dose', 'result_generated', { has_value: result.weightBasedMg != null }, { minIntervalMs: 1500, rateKey: 'peds_dose' });
        }

        const APGAR_RUBRIC = window.NursePathScales.apgar;
        const BRADEN_RUBRIC = window.NursePathScales.braden;
        const GCS_RUBRIC = window.NursePathScales.gcs;

        function blankApgar() {
            const row = {};
            APGAR_RUBRIC.forEach((r) => { row[r.id] = null; });
            return row;
        }
        const apgarByMinute = { '1': blankApgar(), '5': blankApgar(), '10': blankApgar() };
        let apgarMinute = '1';
        const bradenState = {};
        const gcsState = { eye: null, verbal: null, motor: null };
        const scaleOpen = { gcs: 'eye', braden: 'sensory' };
        let scaleCopyText = { apgar: '', gcs: '', braden: '', ron: '' };

        function scaleOptionMatches(selected, value) {
            return String(selected) === String(value);
        }

        function nextUnansweredId(rubric, stateObj) {
            const next = rubric.find((item) => stateObj[item.id] == null || stateObj[item.id] === '');
            return next ? next.id : null;
        }

        function setScaleBand(id, band) {
            const el = document.getElementById(id);
            if (el) el.dataset.band = band || 'pending';
        }

        function syncScaleCopy(key, btnId) {
            const btn = document.getElementById(btnId);
            if (!btn) return;
            btn.disabled = !scaleCopyText[key];
        }

        function bindScaleButton(id, handler) {
            const btn = document.getElementById(id);
            if (!btn || btn.dataset.bound === '1') return;
            btn.dataset.bound = '1';
            btn.addEventListener('click', handler);
        }

        async function copyScaleResult(key, btn) {
            const text = scaleCopyText[key];
            if (!text) {
                const prev = btn.textContent;
                btn.textContent = 'Finish the score';
                setTimeout(() => { btn.textContent = prev; }, 1200);
                return;
            }
            try {
                await navigator.clipboard.writeText(text);
                const prev = btn.textContent;
                btn.textContent = 'Copied';
                setTimeout(() => { btn.textContent = prev; }, 1200);
                trackUsageSafe(key === 'ron' ? 'rule_of_nines' : key, 'copy_reference', {}, { minIntervalMs: 1200, rateKey: `${key}_copy` });
            } catch (e) {
                const prev = btn.textContent;
                btn.textContent = 'Copy failed';
                setTimeout(() => { btn.textContent = prev; }, 1200);
            }
        }

        function renderScaleAccordion(host, rubric, stateObj, uiKey, onChange) {
            if (!host) return;
            host.innerHTML = rubric.map((item) => {
                const selected = stateObj[item.id];
                const chosen = item.options.find((opt) => scaleOptionMatches(selected, opt.value));
                const open = scaleOpen[uiKey] === item.id;
                const summary = chosen
                    ? `${item.short || item.name}: ${chosen.value === 'NT' ? 'VT' : chosen.value}, ${chosen.label}`
                    : 'Not scored';
                const optionsHtml = item.options.map((opt) => {
                    const isSel = scaleOptionMatches(selected, opt.value);
                    const badge = opt.value === 'NT' ? 'VT' : opt.value;
                    return `<button type="button" class="scale-opt${isSel ? ' is-selected' : ''}" data-id="${escapeGuideHtml(item.id)}" data-value="${escapeGuideHtml(opt.value)}" aria-pressed="${isSel ? 'true' : 'false'}">
                        <span class="scale-opt-num">${escapeGuideHtml(badge)}</span>
                        <span class="scale-opt-copy">
                            <span class="scale-opt-label">${escapeGuideHtml(opt.label)}</span>
                            <span class="scale-opt-desc">${escapeGuideHtml(opt.desc)}</span>
                        </span>
                        <span class="scale-opt-mark" aria-hidden="true">${isSel ? '✓' : ''}</span>
                    </button>`;
                }).join('');
                return `<section class="scale-sec${open ? ' is-open' : ''}${chosen ? ' is-done' : ''}">
                    <button type="button" class="scale-sec-head" data-id="${escapeGuideHtml(item.id)}" aria-expanded="${open ? 'true' : 'false'}">
                        <span class="scale-sec-name">${escapeGuideHtml(item.name)}</span>
                        <span class="scale-sec-sum">${escapeGuideHtml(summary)}</span>
                    </button>
                    <div class="scale-sec-body"${open ? '' : ' hidden'}>${optionsHtml}</div>
                </section>`;
            }).join('');

            host.querySelectorAll('.scale-sec-head').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-id');
                    scaleOpen[uiKey] = scaleOpen[uiKey] === id ? null : id;
                    renderScaleAccordion(host, rubric, stateObj, uiKey, onChange);
                });
            });
            host.querySelectorAll('.scale-opt').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-id');
                    const raw = btn.getAttribute('data-value');
                    stateObj[id] = raw === 'NT' ? 'NT' : Number(raw);
                    scaleOpen[uiKey] = nextUnansweredId(rubric, stateObj);
                    renderScaleAccordion(host, rubric, stateObj, uiKey, onChange);
                    onChange();
                });
            });
        }

        function renderApgarTable() {
            const host = document.getElementById('apgar-inputs');
            const state = apgarByMinute[apgarMinute];
            if (!host || !state) return;
            host.innerHTML = APGAR_RUBRIC.map((item) => {
                const chosen = item.options.find((opt) => state[item.id] === opt.value);
                const cells = item.options.slice().sort((a, b) => a.value - b.value).map((opt) => {
                    const isSel = state[item.id] === opt.value;
                    return `<button type="button" class="apgar-cell${isSel ? ' is-selected' : ''}" data-id="${item.id}" data-value="${opt.value}" aria-pressed="${isSel ? 'true' : 'false'}">
                        <span class="apgar-cell-num">${opt.value}</span>
                        <span class="apgar-cell-label">${escapeGuideHtml(opt.label)}</span>
                    </button>`;
                }).join('');
                return `<div class="apgar-row">
                    <div class="apgar-row-name">${escapeGuideHtml(item.name)}</div>
                    <div class="apgar-cells">${cells}</div>
                    <p class="apgar-row-desc">${escapeGuideHtml(chosen ? chosen.desc : (item.hint || 'Tap 0, 1, or 2.'))}</p>
                </div>`;
            }).join('');
            host.querySelectorAll('.apgar-cell').forEach((btn) => {
                btn.addEventListener('click', () => {
                    state[btn.getAttribute('data-id')] = Number(btn.getAttribute('data-value'));
                    renderApgarTable();
                    calcApgar();
                });
            });
            document.querySelectorAll('.apgar-min').forEach((btn) => {
                const min = btn.getAttribute('data-min');
                if (!min) return;
                const on = min === apgarMinute;
                btn.classList.toggle('is-selected', on);
                btn.setAttribute('aria-pressed', on ? 'true' : 'false');
                btn.innerHTML = on
                    ? `${min} min <span class="scale-opt-mark" aria-hidden="true">✓</span>`
                    : `${min} min`;
            });
        }

        function setApgarMinute(min) {
            if (!apgarByMinute[min]) return;
            apgarMinute = min;
            renderApgarTable();
            calcApgar();
        }

        function initApgarInputs() {
            const host = document.getElementById('apgar-inputs');
            if (!host) return;
            bindScaleButton('apgar-copy', (e) => copyScaleResult('apgar', e.currentTarget));
            bindScaleButton('apgar-reset', () => {
                apgarByMinute[apgarMinute] = blankApgar();
                renderApgarTable();
                calcApgar();
            });
            document.querySelectorAll('.apgar-min').forEach((btn) => {
                if (btn.dataset.bound === '1') return;
                btn.dataset.bound = '1';
                btn.addEventListener('click', () => setApgarMinute(btn.getAttribute('data-min')));
            });
            renderApgarTable();
            calcApgar();
        }

        function calcApgar() {
            const calc = window.NursePathCalculators;
            if (!calc) return;
            const state = apgarByMinute[apgarMinute];
            const answered = APGAR_RUBRIC.filter((r) => state[r.id] != null);
            const totalEl = document.getElementById('apgar-total');
            const interpEl = document.getElementById('apgar-interp');
            const sticky = document.getElementById('apgar-sticky');
            if (answered.length < APGAR_RUBRIC.length) {
                scaleCopyText.apgar = '';
                const soFar = answered.reduce((sum, r) => sum + state[r.id], 0);
                if (totalEl) totalEl.textContent = answered.length ? `APGAR ${soFar} so far` : 'APGAR —';
                if (interpEl) interpEl.textContent = `${answered.length} of 5 at ${apgarMinute} min. Select every sign.`;
                if (sticky) sticky.dataset.band = 'pending';
                syncScaleCopy('apgar', 'apgar-copy');
                return;
            }
            const result = calc.apgarScore(state);
            const band = result.total <= 3 ? 'severe' : (result.total <= 6 ? 'moderate' : 'mild');
            const parts = APGAR_RUBRIC.map((r) => `${r.short} ${state[r.id]}`).join(', ');
            if (totalEl) totalEl.textContent = `APGAR ${result.total} at ${apgarMinute} min`;
            if (interpEl) interpEl.textContent = result.interpretation;
            if (sticky) sticky.dataset.band = band;
            scaleCopyText.apgar = `APGAR ${result.total} at ${apgarMinute} min. ${parts}. ${result.interpretation}`;
            syncScaleCopy('apgar', 'apgar-copy');
            const meaning = document.getElementById('apgar-learn-meaning');
            if (meaning) meaning.textContent = `Total ${result.total} of 10 at ${apgarMinute} min. ${result.interpretation}`;
            trackUsageSafe('apgar', 'result_generated', { total: result.total, minute: apgarMinute }, { minIntervalMs: 1500, rateKey: 'apgar' });
        }

        function gcsParts() {
            const e = gcsState.eye != null ? `E${gcsState.eye}` : 'E—';
            const v = gcsState.verbal == null ? 'V—' : (gcsState.verbal === 'NT' ? 'VT' : `V${gcsState.verbal}`);
            const m = gcsState.motor != null ? `M${gcsState.motor}` : 'M—';
            return `${e} ${v} ${m}`;
        }

        function initGcsInputs() {
            const host = document.getElementById('gcs-inputs');
            if (!host) return;
            bindScaleButton('gcs-copy', (e) => copyScaleResult('gcs', e.currentTarget));
            bindScaleButton('gcs-reset', () => {
                gcsState.eye = null;
                gcsState.verbal = null;
                gcsState.motor = null;
                scaleOpen.gcs = 'eye';
                renderScaleAccordion(host, GCS_RUBRIC.map((r) => ({ ...r, id: r.key })), gcsState, 'gcs', calcGCS);
                calcGCS();
            });
            renderScaleAccordion(host, GCS_RUBRIC.map((r) => ({ ...r, id: r.key })), gcsState, 'gcs', calcGCS);
            calcGCS();
        }

        function calcGCS() {
            const calc = window.NursePathCalculators;
            if (!calc) return;
            const totalEl = document.getElementById('gcs-total');
            const sevEl = document.getElementById('gcs-severity');
            const attentionEl = document.getElementById('gcs-learn-attention');
            const meaning = document.getElementById('gcs-learn-meaning');
            const parts = gcsParts();
            const ready = gcsState.eye != null && gcsState.verbal != null && gcsState.motor != null;
            if (!ready) {
                scaleCopyText.gcs = '';
                const started = gcsState.eye != null || gcsState.verbal != null || gcsState.motor != null;
                if (totalEl) totalEl.textContent = started ? `GCS ${parts}` : parts;
                if (sevEl) sevEl.textContent = started ? 'Select Eye, Verbal, and Motor.' : '';
                setScaleBand('gcs-sticky', 'pending');
                syncScaleCopy('gcs', 'gcs-copy');
                if (meaning) meaning.textContent = 'Mild 13–15 · Moderate 9–12 · Severe ≤8';
                if (attentionEl) attentionEl.textContent = 'Score Eye, Verbal, and Motor for a watch/report cue. Soft guidance only; confirm with your Clinical Instructor.';
                return;
            }
            if (gcsState.verbal === 'NT') {
                const line = `GCS E${gcsState.eye} VT M${gcsState.motor}`;
                if (totalEl) totalEl.textContent = line;
                if (sevEl) sevEl.textContent = 'Verbal not assessed. Not a 3–15 total.';
                setScaleBand('gcs-sticky', 'pending');
                scaleCopyText.gcs = `${line}, verbal not assessed`;
                syncScaleCopy('gcs', 'gcs-copy');
                if (meaning) meaning.textContent = 'Verbal not assessed (VT). Do not add a fake verbal point.';
                if (attentionEl) attentionEl.textContent = 'Chart VT when the person cannot speak. Confirm how your unit totals an intubated GCS with your Clinical Instructor.';
                trackUsageSafe('gcs', 'result_generated', { verbal: 'NT' }, { minIntervalMs: 1500, rateKey: 'gcs' });
                return;
            }
            const result = calc.gcsScore(gcsState.eye, gcsState.verbal, gcsState.motor);
            const band = result.total <= 8 ? 'severe' : (result.total <= 12 ? 'moderate' : 'mild');
            const word = band;
            if (totalEl) totalEl.textContent = `GCS ${result.total} (E${result.eye} V${result.verbal} M${result.motor})`;
            if (sevEl) sevEl.textContent = result.severity;
            setScaleBand('gcs-sticky', band);
            scaleCopyText.gcs = `GCS ${result.total} (E${result.eye} V${result.verbal} M${result.motor}), ${word}`;
            syncScaleCopy('gcs', 'gcs-copy');
            if (meaning) meaning.textContent = `${result.severity} · Document E${result.eye}V${result.verbal}M${result.motor}`;
            if (attentionEl) attentionEl.textContent = result.attention || '';
            trackUsageSafe('gcs', 'result_generated', { total: result.total }, { minIntervalMs: 1500, rateKey: 'gcs' });
        }

        function initBradenInputs() {
            const host = document.getElementById('braden-inputs');
            if (!host) return;
            if (!Object.keys(bradenState).length) {
                BRADEN_RUBRIC.forEach((r) => { bradenState[r.id] = null; });
            }
            bindScaleButton('braden-copy', (e) => copyScaleResult('braden', e.currentTarget));
            bindScaleButton('braden-reset', () => {
                BRADEN_RUBRIC.forEach((r) => { bradenState[r.id] = null; });
                scaleOpen.braden = 'sensory';
                renderScaleAccordion(host, BRADEN_RUBRIC, bradenState, 'braden', calcBraden);
                calcBraden();
            });
            renderScaleAccordion(host, BRADEN_RUBRIC, bradenState, 'braden', calcBraden);
            calcBraden();
        }

        function calcBraden() {
            const calc = window.NursePathCalculators;
            if (!calc) return;
            const answered = BRADEN_RUBRIC.filter((r) => bradenState[r.id] != null);
            const totalEl = document.getElementById('braden-total');
            const riskEl = document.getElementById('braden-risk');
            const attentionEl = document.getElementById('braden-learn-attention');
            if (answered.length < BRADEN_RUBRIC.length) {
                scaleCopyText.braden = '';
                const soFar = answered.reduce((sum, r) => sum + bradenState[r.id], 0);
                if (totalEl) totalEl.textContent = answered.length ? `Braden ${soFar} so far` : 'Braden —';
                if (riskEl) riskEl.textContent = `${answered.length} of 6 scored.`;
                setScaleBand('braden-sticky', 'pending');
                syncScaleCopy('braden', 'braden-copy');
                if (attentionEl) attentionEl.textContent = 'Score all six subscales for risk-band and prevention-focus cues. Soft guidance only; confirm with your Clinical Instructor.';
                return;
            }
            const result = calc.bradenScore(bradenState);
            let band = 'low';
            if (result.total <= 12) band = 'severe';
            else if (result.total <= 14) band = 'moderate';
            else if (result.total <= 18) band = 'mild';
            const parts = BRADEN_RUBRIC.map((r) => `${r.short} ${bradenState[r.id]}`).join(', ');
            if (totalEl) totalEl.textContent = `Braden ${result.total} of 23`;
            if (riskEl) riskEl.textContent = result.risk;
            setScaleBand('braden-sticky', band);
            scaleCopyText.braden = `Braden ${result.total} of 23, ${result.risk}. ${parts}`;
            syncScaleCopy('braden', 'braden-copy');
            const meaning = document.getElementById('braden-learn-meaning');
            if (meaning) meaning.textContent = `Total ${result.total} of 23. ${result.risk}`;
            if (attentionEl) attentionEl.textContent = result.attention || '';
            trackUsageSafe('braden', 'result_generated', { total: result.total }, { minIntervalMs: 1500, rateKey: 'braden' });
        }

        function blankRonSheet() {
            return {
                trunkUpper: 0,
                trunkLower: 0,
                armViewerLeft: 0,
                armViewerRight: 0,
                legViewerLeft: 0,
                legViewerRight: 0
            };
        }
        const ronViewState = { head: 0, perineum: 0, front: blankRonSheet(), back: blankRonSheet() };
        let ronView = 'front';

        function ronStateWord(frac) {
            if (frac === 1) return 'Full';
            if (frac === 0.5) return '1/2';
            return '';
        }

        function ronCyclesHalf(regionId) {
            return regionId === 'head' || regionId === 'trunkUpper' || regionId === 'trunkLower' || regionId === 'perineum';
        }

        function ronStoredFrac(regionId, view) {
            if (regionId === 'head' || regionId === 'perineum') return ronViewState[regionId] || 0;
            const sheet = ronViewState[view || ronView];
            return (sheet && sheet[regionId]) || 0;
        }

        function ronSetFrac(regionId, view, next) {
            if (regionId === 'head' || regionId === 'perineum') ronViewState[regionId] = next;
            else if (ronViewState[view]) ronViewState[view][regionId] = next;
        }

        function ronAvg(a, b) {
            return ((a || 0) + (b || 0)) / 2;
        }

        function ronCalculatorFractions() {
            const front = ronViewState.front;
            const back = ronViewState.back;
            return {
                head: ronViewState.head || 0,
                perineum: ronViewState.perineum || 0,
                chest: ronAvg(front.trunkUpper, front.trunkLower),
                back: ronAvg(back.trunkUpper, back.trunkLower),
                arm_r: ronAvg(front.armViewerLeft, back.armViewerRight),
                arm_l: ronAvg(front.armViewerRight, back.armViewerLeft),
                leg_r: ronAvg(front.legViewerLeft, back.legViewerRight),
                leg_l: ronAvg(front.legViewerRight, back.legViewerLeft)
            };
        }

        function ronBackKey(regionId) {
            const swap = {
                armViewerLeft: 'armViewerRight',
                armViewerRight: 'armViewerLeft',
                legViewerLeft: 'legViewerRight',
                legViewerRight: 'legViewerLeft'
            };
            return swap[regionId] || regionId;
        }

        function ronDisplay(id) {
            if (id === 'head' || id === 'perineum' || ronView !== 'both') {
                const frac = ronStoredFrac(id, ronView === 'both' ? 'front' : ronView);
                const state = frac === 1 ? 'full' : (frac === 0.5 ? 'half' : 'off');
                return { state, word: ronStateWord(frac) };
            }
            const front = ronViewState.front[id] || 0;
            const back = ronViewState.back[ronBackKey(id)] || 0;
            if (front !== back) return { state: 'mixed', word: 'Mixed' };
            const state = front === 1 ? 'full' : (front === 0.5 ? 'half' : 'off');
            return { state, word: ronStateWord(front) };
        }

        function ronRegionLabel(id) {
            const patientRightOnLeft = ronView !== 'back';
            const side = (viewerLeft) => ((viewerLeft ? patientRightOnLeft : !patientRightOnLeft) ? 'Right' : 'Left');
            const where = ronView === 'both' ? 'both sides' : ronView;
            const names = {
                head: 'Head',
                trunkUpper: ronView === 'both' ? 'Upper trunk, both sides' : `Upper trunk, ${ronView}`,
                trunkLower: ronView === 'both' ? 'Lower trunk, both sides' : `Lower trunk, ${ronView}`,
                armViewerLeft: `${side(true)} arm, ${where}`,
                armViewerRight: `${side(false)} arm, ${where}`,
                legViewerLeft: `${side(true)} leg, ${where}`,
                legViewerRight: `${side(false)} leg, ${where}`,
                perineum: 'Perineum'
            };
            return names[id] || id;
        }

        function ronGroup(id, shape, percent, labelX, labelY, small) {
            const shown = ronDisplay(id);
            const word = shown.word;
            const stateText = word && id !== 'perineum'
                ? `<text class="ron-state${small ? ' ron-small' : ''}" x="${labelX}" y="${labelY + (small ? 14 : 16)}">${word}</text>`
                : '';
            const spoken = `${ronRegionLabel(id)} ${percent}${word ? ', ' + word : ', off'}`;
            return `<g class="ron-region" data-region="${id}" data-state="${shown.state}" tabindex="0" role="button" aria-label="${escapeGuideHtml(spoken)}" aria-pressed="${shown.state === 'off' ? 'false' : 'true'}">
                ${shape}
                <text x="${labelX}" y="${labelY}"${small ? ' class="ron-small"' : ''}>${percent}</text>
                ${stateText}
            </g>`;
        }

        function ronFigureMarkup() {
            const whole = ronView === 'both';
            const leftMark = ronView === 'back' ? 'L' : 'R';
            const rightMark = ronView === 'back' ? 'R' : 'L';
            const perineumShown = ronDisplay('perineum');
            const perineumLine = `Perineum 1%${perineumShown.word ? ' · ' + perineumShown.word : ''}`;
            const viewName = ronView === 'both' ? 'both sides' : ronView;
            const pct = {
                head: '9%',
                trunkUpper: whole ? '18%' : '9%',
                trunkLower: whole ? '18%' : '9%',
                arm: whole ? '9%' : '4.5%',
                leg: whole ? '18%' : '9%',
                perineum: '1%'
            };
            const viewBtn = (view, label) => {
                const on = ronView === view;
                return `<button type="button" class="ron-view${on ? ' is-selected' : ''}" data-view="${view}" aria-pressed="${on ? 'true' : 'false'}">${label}</button>`;
            };
            return `<div class="ron-views" role="group" aria-label="Body view">
                ${viewBtn('front', 'Front')}
                ${viewBtn('back', 'Back')}
                ${viewBtn('both', 'Both')}
            </div>
            <svg viewBox="0 0 240 440" class="ron-body" role="group" aria-label="Rule of Nines body, ${viewName}">
                ${ronGroup('head', '<circle cx="120" cy="32" r="26"/><rect x="109" y="55" width="22" height="18" rx="6" pointer-events="none"/>', pct.head, 120, 36, false)}
                ${ronGroup('trunkUpper', '<path d="M82 82 Q120 70 158 82 L154 150 L86 150 Z"/>', pct.trunkUpper, 120, 120, false)}
                ${ronGroup('trunkLower', '<path d="M86 153 L154 153 L150 214 L90 214 Z"/>', pct.trunkLower, 120, 188, false)}
                ${ronGroup('armViewerLeft', '<path d="M78 86 Q54 88 46 106 L24 222 Q22 240 38 242 Q52 242 54 226 L72 130 Z"/>', pct.arm, 46, 170, true)}
                ${ronGroup('armViewerRight', '<path d="M162 86 Q186 88 194 106 L216 222 Q218 240 202 242 Q188 242 186 226 L168 130 Z"/>', pct.arm, 194, 170, true)}
                ${ronGroup('perineum', '<rect class="ron-hitpad" x="86" y="216" width="68" height="21" rx="8"/><rect x="106" y="217" width="28" height="18" rx="8"/>', pct.perineum, 120, 230, true)}
                ${ronGroup('legViewerLeft', '<rect class="ron-hitpad" x="78" y="238" width="41" height="192"/><path d="M86 238 L118 238 L116 330 L112 418 Q111 430 97 430 Q82 430 82 418 L80 330 Z"/>', pct.leg, 100, 320, false)}
                ${ronGroup('legViewerRight', '<rect class="ron-hitpad" x="121" y="238" width="41" height="192"/><path d="M154 238 L122 238 L124 330 L128 418 Q129 430 143 430 Q158 430 158 418 L160 330 Z"/>', pct.leg, 140, 320, false)}
                <text class="ron-side" x="12" y="24">${leftMark}</text>
                <text class="ron-side" x="228" y="24" text-anchor="end">${rightMark}</text>
            </svg>
            <button type="button" class="scale-action ron-perineum-btn" data-region="perineum">${perineumLine}</button>`;
        }

        function initRuleOfNines() {
            const calc = window.NursePathCalculators;
            const host = document.getElementById('ron-figure');
            if (!calc || !host) return;
            bindScaleButton('ron-copy', (e) => copyScaleResult('ron', e.currentTarget));
            bindScaleButton('ron-reset', () => resetRuleOfNines());
            if (host.dataset.ready !== '1') {
                host.innerHTML = ronFigureMarkup();
                host.addEventListener('click', (e) => {
                    const viewBtn = e.target.closest('[data-view]');
                    if (viewBtn && host.contains(viewBtn)) {
                        const nextView = viewBtn.getAttribute('data-view');
                        ronView = nextView === 'back' || nextView === 'both' ? nextView : 'front';
                        renderRuleOfNines();
                        return;
                    }
                    const part = e.target.closest('[data-region]');
                    if (part && host.contains(part)) cycleRonRegion(part.getAttribute('data-region'));
                });
                host.addEventListener('keydown', (e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return;
                    const part = e.target.closest('.ron-region');
                    if (!part) return;
                    e.preventDefault();
                    cycleRonRegion(part.getAttribute('data-region'));
                });
                host.dataset.ready = '1';
            }
            renderRuleOfNines();
        }

        function cycleRonBoth(regionId) {
            if (regionId === 'head' || regionId === 'perineum') {
                const current = ronViewState[regionId] || 0;
                ronViewState[regionId] = current === 0 ? 0.5 : (current === 0.5 ? 1 : 0);
                return;
            }
            const frontKey = regionId;
            const backKey = ronBackKey(regionId);
            const front = ronViewState.front[frontKey] || 0;
            const back = ronViewState.back[backKey] || 0;
            let next;
            if (front !== back) next = 1;
            else if (ronCyclesHalf(regionId)) next = front === 0 ? 0.5 : (front === 0.5 ? 1 : 0);
            else next = front === 1 ? 0 : 1;
            ronViewState.front[frontKey] = next;
            ronViewState.back[backKey] = next;
        }

        function cycleRonRegion(regionId) {
            if (ronView === 'both') {
                cycleRonBoth(regionId);
            } else {
                const current = ronStoredFrac(regionId, ronView);
                const next = ronCyclesHalf(regionId)
                    ? (current === 0 ? 0.5 : (current === 0.5 ? 1 : 0))
                    : (current === 1 ? 0 : 1);
                ronSetFrac(regionId, ronView, next);
            }
            renderRuleOfNines();
        }

        function renderRuleOfNines() {
            const calc = window.NursePathCalculators;
            if (!calc) return;
            const host = document.getElementById('ron-figure');
            if (host && host.dataset.ready === '1') host.innerHTML = ronFigureMarkup();
            const result = calc.ruleOfNines(ronCalculatorFractions());
            const totalEl = document.getElementById('ron-tbsa');
            if (totalEl) totalEl.textContent = `${result.tbsa}% TBSA`;
            const band = result.tbsa > 15 ? 'severe' : (result.tbsa > 0 ? 'mild' : 'pending');
            setScaleBand('ron-sticky', band);
            const breakdownEl = document.getElementById('ron-breakdown');
            const breakdown = result.breakdown.length
                ? result.breakdown.map((b) => `${b.label}: ${b.percent}%`).join(' · ')
                : 'No regions selected';
            if (breakdownEl) breakdownEl.textContent = breakdown;
            scaleCopyText.ron = result.tbsa > 0
                ? `TBSA ${result.tbsa}% (adult Rule of Nines). ${breakdown}. ${result.note}`
                : '';
            syncScaleCopy('ron', 'ron-copy');
            const ronMeaning = document.getElementById('ron-learn-meaning');
            if (ronMeaning) ronMeaning.textContent = result.tbsa > 0 ? `${result.tbsa}% TBSA. ${result.note}` : 'Adult Rule of Nines TBSA estimate for teaching.';
            trackUsageSafe('rule_of_nines', 'feature_use', { tbsa: result.tbsa }, { minIntervalMs: 2000, rateKey: 'ron_update' });
        }

        function resetRuleOfNines() {
            ronViewState.head = 0;
            ronViewState.perineum = 0;
            ronViewState.front = blankRonSheet();
            ronViewState.back = blankRonSheet();
            renderRuleOfNines();
        }

        window.openClinicalTool = openClinicalTool;
        window.openHubTool = openHubTool;
        window.backToToolsHub = backToToolsHub;
        window.openToolGuide = openToolGuide;
        window.closeToolGuide = closeToolGuide;
        window.setHubMode = setHubMode;
        window.setStudyTab = setStudyTab;
        window.submitStudyQuizAnswer = submitStudyQuizAnswer;
        window.advanceStudyQuiz = advanceStudyQuiz;
        window.retakeStudyQuiz = retakeStudyQuiz;
        window.pushNursePathState = pushNursePathState;
        window.replaceNursePathState = replaceNursePathState;
        window.calcPediatricDose = calcPediatricDose;
        window.calcApgar = calcApgar;
        window.calcGCS = calcGCS;
        window.initGcsInputs = initGcsInputs;
        window.calcBraden = calcBraden;
        window.cycleRonRegion = cycleRonRegion;
        window.resetRuleOfNines = resetRuleOfNines;


        // Initialize calc date to today
        document.addEventListener('DOMContentLoaded', function() {
            const today = new Date().toISOString().split('T')[0];
            const calcDate = document.getElementById('calc-date');
            if (calcDate) calcDate.value = today;
            const wardSearch = document.getElementById('ward-tool-search');
            if (!wardSearch) return;
            wardSearch.addEventListener('input', function () {
                const q = wardSearch.value.trim().toLowerCase();
                document.querySelectorAll('#tools-hub .tool-hub-card').forEach(function (card) {
                    card.hidden = q.length > 0 && card.textContent.toLowerCase().indexOf(q) === -1;
                });
                document.querySelectorAll('#tools-hub [data-ward-group]').forEach(function (group) {
                    const any = group.querySelector('.tool-hub-card:not([hidden])');
                    const label = group.previousElementSibling;
                    if (label && label.classList.contains('ward-group-label')) label.hidden = !any;
                });
            });
        });

        // Calculators stay button-driven so each result is an explicit, logged action.

        // ------------------ OTC Medicines Data + Search ------------------
        const otcDatabase = window.NursePathOTCData || [];

        const otcListEl = document.getElementById('otc-list');
        const otcDetailEl = document.getElementById('otc-detail');
        const otcSearch = document.getElementById('otc-search');

        function escapeRegex(s){ return s.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&"); }

        function highlight(text, term){
            if(!term) return text;
            const re = new RegExp(escapeRegex(term), 'ig');
            return text.replace(re, m => `<mark class="rf-hit">${m}</mark>`);
        }

        // OPTIMIZATION: Live analysis with debounced tracking
        let vitalSignsDebounceTimer = null;
        const VITAL_SIGNS_DEBOUNCE_MS = 500;
        let hasTrackedVitalsOpen = false;

        // OPTIMIZATION: Initialize live vital signs analysis on field change with proper event tracking
        function initVitalSignsLiveAnalysis() {
            const vitalFields = ['sys', 'dia', 'temp', 'hr', 'rr', 'age', 'sex', 'pregnancies', 'pregnant', 'conditions'];
            vitalFields.forEach(fieldId => {
                const field = document.getElementById(fieldId);
                if (field) {
                    const onChange = () => {
                        if (fieldId === 'age' || fieldId === 'sex') syncVitalsObFields();
                        // OPTIMIZATION: Track 'vitals', 'feature_open' on first interaction
                        if (!hasTrackedVitalsOpen) {
                            hasTrackedVitalsOpen = true;
                            trackUsageSafe('vitals', 'feature_open', {
                                trigger: 'field_changed',
                                field: fieldId
                            }, { minIntervalMs: 5000, rateKey: 'vitals_feature_open' });
                        }

                        // OPTIMIZATION: Debounce live analysis + tracking
                        if (vitalSignsDebounceTimer) {
                            clearTimeout(vitalSignsDebounceTimer);
                        }
                        vitalSignsDebounceTimer = setTimeout(() => {
                            const analysisResult = liveAnalyze();
                            
                            // OPTIMIZATION: Track 'vitals', 'result_generated' on debounced live analysis run (NOT per keystroke)
                            if (analysisResult && analysisResult.ok) {
                                trackUsageSafe('vitals', 'result_generated', {
                                    source: 'live_analysis',
                                    priority: analysisResult.priority,
                                    findings_count: analysisResult.findings_count,
                                    recommendation_count: analysisResult.recommendation_count,
                                    has_comorbidity: analysisResult.has_comorbidity,
                                    pregnant: analysisResult.pregnant
                                }, { minIntervalMs: 250, rateKey: `live_analysis_${Date.now()}` });
                            }
                            
                            vitalSignsDebounceTimer = null;
                        }, VITAL_SIGNS_DEBOUNCE_MS);
                    };
                    field.addEventListener('change', onChange);
                    field.addEventListener('input', () => {
                        if (fieldId === 'age' || fieldId === 'sex') syncVitalsObFields();
                    });
                }
            });
            syncVitalsObFields();
        }

        function updateNpStatusMeta() {
            const onlineEl = document.getElementById('npOnlineStatus');
            const packEl = document.getElementById('npPackStamp');
            if (onlineEl) {
                onlineEl.textContent = navigator.onLine ? 'Online' : 'Offline — cached copy in use';
            }
            if (packEl) {
                packEl.textContent = 'Reference pack nursepath-v2.4.20';
            }
            const otcStamp = document.getElementById('otcPackStamp');
            if (otcStamp) otcStamp.textContent = 'Reference pack nursepath-v2.4.20';
        }
        window.updateNpStatusMeta = updateNpStatusMeta;

        // State for OTC list preview - incremental loading
        let otcVisibleCount = 3;
        const OTC_INCREMENT = 3;
        let otcBrowseFilter = 'all';
        window.otcDatabase = otcDatabase;
        // OPTIMIZATION: Debounce timer for OTC search input
        let otcSearchDebounceTimer = null;
        const OTC_SEARCH_DEBOUNCE_MS = 300;

        const OTC_BROWSE_FILTERS = [
            { id: 'all', label: 'All' },
            { id: 'pain', label: 'Pain', tags: ['pain', 'fever', 'analgesic', 'nsaid', 'dysmenorrhea', 'inflammation', 'arthritis'] },
            { id: 'allergy', label: 'Allergy', tags: ['allergy', 'antihistamine', 'urticaria', 'rhinitis'] },
            { id: 'cough', label: 'Cough/Cold', tags: ['cough', 'cold', 'expectorant', 'decongestant', 'antitussive', 'sinus', 'congestion'] },
            { id: 'gi', label: 'GI', tags: ['reflux', 'heartburn', 'diarrhea', 'constipation', 'antacid', 'nausea', 'gas', 'ppi', 'h2blocker', 'laxative', 'antidiarrheal', 'digestive'] },
            { id: 'skin', label: 'Skin', tags: ['skin', 'topical', 'fungal', 'antiseptic', 'wound', 'rash', 'itching', 'steroid'] }
        ];

        function otcShortClass(item) {
            const tags = (item.tags || []).map((t) => String(t).toLowerCase());
            const rules = [
                { keys: ['nsaid'], label: 'NSAID', color: '#fb923c' },
                { keys: ['antihistamine', 'allergy'], label: 'Antihistamine', color: '#a78bfa' },
                { keys: ['ppi'], label: 'PPI', color: '#34d399' },
                { keys: ['h2blocker'], label: 'H2 blocker', color: '#2dd4bf' },
                { keys: ['antacid'], label: 'Antacid', color: '#4ade80' },
                { keys: ['antitussive'], label: 'Antitussive', color: '#38bdf8' },
                { keys: ['expectorant'], label: 'Expectorant', color: '#22d3ee' },
                { keys: ['decongestant', 'cold'], label: 'Cold', color: '#60a5fa' },
                { keys: ['laxative', 'stool softener', 'constipation'], label: 'Laxative', color: '#c084fc' },
                { keys: ['antidiarrheal', 'diarrhea'], label: 'Antidiarrheal', color: '#f472b6' },
                { keys: ['bronchodilator', 'asthma'], label: 'Bronchodilator', color: '#67e8f9' },
                { keys: ['herbal', 'doh-approved'], label: 'Herbal', color: '#86efac' },
                { keys: ['antifungal'], label: 'Antifungal', color: '#fbbf24' },
                { keys: ['antiseptic', 'wound'], label: 'Antiseptic', color: '#facc15' },
                { keys: ['antibiotic'], label: 'Antibiotic', color: '#f59e0b' },
                { keys: ['rehydration', 'electrolytes'], label: 'ORS', color: '#2dd4bf' },
                { keys: ['gas', 'bloating'], label: 'Antigas', color: '#a3e635' },
                { keys: ['antiemetic', 'nausea', 'motion sickness'], label: 'Nausea', color: '#e879f9' },
                { keys: ['supplement', 'vitamin', 'iron', 'zinc'], label: 'Supplement', color: '#94a3b8' },
                { keys: ['skin', 'steroid', 'topical'], label: 'Topical', color: '#fdba74' },
                { keys: ['analgesic', 'pain', 'fever'], label: 'Analgesic', color: '#f87171' },
                { keys: ['cough'], label: 'Cough', color: '#38bdf8' }
            ];
            for (const rule of rules) {
                if (rule.keys.some((k) => tags.includes(k) || tags.some((t) => t.includes(k)))) {
                    return rule;
                }
            }
            return { label: 'OTC', color: '#fbbf24' };
        }

        window.otcShortClass = otcShortClass;

        function otcMatchesBrowseFilter(item) {
            if (otcBrowseFilter === 'all') return true;
            const filter = OTC_BROWSE_FILTERS.find((f) => f.id === otcBrowseFilter);
            if (!filter || !filter.tags) return true;
            const tags = (item.tags || []).map((t) => String(t).toLowerCase());
            return filter.tags.some((t) => tags.includes(t) || tags.some((x) => x.includes(t)));
        }

        function otcFilterCount(filter) {
            if (!filter.tags) return otcDatabase.length;
            return otcDatabase.filter((item) => {
                const tags = (item.tags || []).map((t) => String(t).toLowerCase());
                return filter.tags.some((t) => tags.includes(t) || tags.some((x) => x.includes(t)));
            }).length;
        }

        function renderOtcChips() {
            const wrap = document.getElementById('otc-chips');
            if (!wrap || !window.NPRef) return;
            window.NPRef.buildSelect(wrap, {
                id: 'otc-filter',
                label: 'Category',
                value: otcBrowseFilter,
                options: OTC_BROWSE_FILTERS.map((f) => ({ id: f.id, label: f.id === 'all' ? 'All categories' : f.label, count: otcFilterCount(f) })),
                onChange: (value) => {
                    otcBrowseFilter = value;
                    otcVisibleCount = OTC_INCREMENT;
                    renderOTCList(otcSearch ? otcSearch.value : '');
                }
            });
        }

        // IMPROVED SEARCH: Fuzzy/smart search helper with relevance ranking
        function smartSearch(query, item) {
            const q = query.toLowerCase().trim();
            if (!q) return { match: true, score: 0 };

            let score = 0;
            const name = item.name.toLowerCase();
            const brands = (item.ph_brands || []).map(b => b.toLowerCase()).join(' ');
            const uses = (item.uses || '').toLowerCase();
            const tags = (item.tags || []).map(t => t.toLowerCase()).join(' ');
            const additionalInfo = item.additionalInfo || {};
            const generics = (additionalInfo.genericNames || []).map((g) => String(g).toLowerCase()).join(' ');
            const usesExpanded = (additionalInfo.usesExpanded || '').toLowerCase();
            const whenToGiveExpanded = (additionalInfo.whenToGiveExpanded || '').toLowerCase();
            
            // Extract all string fields from additionalInfo into deepText
            const deepText = Object.values(additionalInfo)
                .filter(val => typeof val === 'string')
                .map(val => val.toLowerCase())
                .join(' ');

            // Exact matches get highest score
            if (name === q) return { match: true, score: 1000 };
            if (generics.split(/[,\s]+/).includes(q)) return { match: true, score: 980 };
            if (brands.split(' ').includes(q)) return { match: true, score: 950 };

            // Starts with query
            if (name.startsWith(q)) score += 500;
            if (generics.includes(q)) score += 450;
            if (uses.startsWith(q)) score += 300;
            if (brands.startsWith(q)) score += 400;

            // Contains query
            if (name.includes(q)) score += 200;
            if (brands.includes(q)) score += 150;
            if (uses.includes(q)) score += 100;
            if (usesExpanded.includes(q)) score += 80;
            if (tags.includes(q)) score += 120;
            if (whenToGiveExpanded.includes(q)) score += 70;
            if (deepText.includes(q)) score += 30;

            // Fuzzy: check for partial word matches (e.g. 'fever' matches 'antipyretic')
            const queryWords = q.split(/\s+/);
            const allText = `${name} ${generics} ${brands} ${uses} ${tags} ${usesExpanded} ${whenToGiveExpanded} ${deepText}`;
            queryWords.forEach(word => {
                if (word.length > 2 && allText.includes(word)) score += 40;
            });

            // Related symptom mapping (e.g. 'cough' → 'antitussive', 'diarrhea' → 'antidiarrheal')
            const symptomMap = {
                'cough': ['antitussive', 'decongestant', 'cold'],
                'asthma': ['bronchospasm', 'respiratory', 'breathing', 'broncho'],
                'breathing': ['respiratory', 'broncho', 'asthma', 'dyspnea'],
                'diarrhea': ['antidiarrheal', 'gastro', 'bowel', 'digestive'],
                'fever': ['antipyretic', 'temperature', 'thermal'],
                'pain': ['analgesic', 'ache', 'soreness', 'discomfort'],
                'painkiller': ['analgesic', 'pain relief'],
                'heartburn': ['antacid', 'reflux', 'gerd', 'acid'],
                'allergy': ['antihistamine', 'allergic', 'hives'],
                'nausea': ['antiemetic', 'vomiting', 'gastro'],
                'sore throat': ['throat', 'lozenge', 'pharyngitis', 'analgesic', 'antiseptic'],
                'throat': ['sore throat', 'lozenge', 'pharyngitis', 'analgesic'],
                'toothache': ['dental', 'analgesic', 'pain', 'tooth'],
                'constipation': ['laxative', 'stool', 'bowel', 'fiber'],
                'motion sickness': ['antiemetic', 'nausea', 'dimenhydrinate', 'meclizine', 'travel'],
                'rash': ['antihistamine', 'topical', 'skin', 'itch', 'dermatitis'],
                'skin': ['topical', 'rash', 'itch', 'dermatitis', 'wound'],
                'wound': ['antiseptic', 'wound', 'skin', 'iodine', 'povidone'],
                'wound care': ['antiseptic', 'wound', 'dressing', 'povidone']
            };
            if (symptomMap[q]) {
                symptomMap[q].forEach(related => {
                    if (allText.includes(related)) score += 60;
                });
            }

            return { match: score > 0, score };
        }

        function renderOTCList(filter){
            const q = (filter||'').trim().toLowerCase();
            // OPTIMIZATION: Use DocumentFragment for efficient DOM rendering
            const fragment = document.createDocumentFragment();
            
            // IMPROVED SEARCH: Smart search with relevance ranking + fuzzy fallback
            let matches = otcDatabase
                .filter(otcMatchesBrowseFilter)
                .map(item => ({ item, ...smartSearch(q, item) }))
                .filter(r => r.match)
                .sort((a, b) => b.score - a.score)
                .map(r => r.item);

            let usedFuzzy = false;
            let fuzzyName = '';
            if (q && matches.length === 0 && window.NursePathCalculators && typeof window.NursePathCalculators.nearestDrugMatches === 'function') {
                const suggestions = window.NursePathCalculators.nearestDrugMatches(q, otcDatabase.filter(otcMatchesBrowseFilter), 4);
                const best = suggestions.length ? suggestions[0].dist : 0;
                matches = suggestions
                    .filter((row) => row.dist <= (best === 0 ? 0 : best + 1))
                    .map((row) => row.item);
                usedFuzzy = matches.length > 0;
                fuzzyName = usedFuzzy ? suggestions[0].item.name : '';
            } else if (q && matches.length === 0 && window.NursePathCalculators && typeof window.NursePathCalculators.fuzzyDrugFallback === 'function') {
                matches = window.NursePathCalculators.fuzzyDrugFallback(q, otcDatabase.filter(otcMatchesBrowseFilter));
                usedFuzzy = matches.length > 0;
                fuzzyName = usedFuzzy ? matches[0].name : '';
            }

            const otcCountEl = document.getElementById('otc-count');
            if (window.NPRef) window.NPRef.setCount(otcCountEl, matches.length, otcDatabase.length, 'medicines', q.length > 0 || otcBrowseFilter !== 'all');

            if(matches.length === 0){
                const noMatch = document.createElement('div');
                noMatch.className = 'otc-empty';
                noMatch.textContent = 'No matches found. Try a brand name, generic, or symptom (e.g. fever, cough, sore throat).';
                fragment.appendChild(noMatch);
                otcListEl.innerHTML = '';
                otcListEl.appendChild(fragment);
                return;
            }

            if (usedFuzzy) {
                const hint = document.createElement('div');
                hint.className = 'otc-fuzzy-hint';
                hint.textContent = fuzzyName
                    ? `No exact spelling. Did you mean ${fuzzyName}?`
                    : 'Showing close matches (typo-tolerant search).';
                fragment.appendChild(hint);
            }

            // If searching, show all results; otherwise respect the visible count limit
            const isSearching = q.length > 0;
            const itemsToShow = isSearching ? matches : matches.slice(0, otcVisibleCount);
            const hiddenCount = matches.length - otcVisibleCount;
            const selectedId = window.__nursepathSelectedOtc && window.__nursepathSelectedOtc.id;

            itemsToShow.forEach((item) => {
                const searchTerm = q;
                const title = highlight(item.name, searchTerm);
                const trade = highlight(item.ph_brands.join(', '), searchTerm);
                const usesPreview = highlight(item.uses, searchTerm);
                const klass = otcShortClass(item);
                const dose = (item.additionalInfo && item.additionalInfo.dosing)
                    ? String(item.additionalInfo.dosing).split('.')[0].trim()
                    : (item.whenToGive || '');
                const caution = item.contraindications || '';

                const card = document.createElement('article');
                card.className = 'otc-med-card' + (selectedId && item.id === selectedId ? ' is-active' : '');
                card.dataset.otcId = item.id || '';
                card.style.setProperty('--accent', klass.color);
                card.innerHTML = `
                    <button type="button" class="otc-med-main" aria-expanded="false">
                        <span class="otc-med-meta">
                            <span class="rf-card-title">${title}</span>
                            <span class="rf-card-sub">${trade}</span>
                            <span class="otc-med-tag">${klass.label}</span>
                            <span class="otc-med-uses">${usesPreview}</span>
                        </span>
                        <span class="otc-expand-chevron" aria-hidden="true"></span>
                    </button>
                    <div class="otc-med-panel" hidden>
                        <div class="otc-med-fact"><span>Dose</span><div>${dose || 'See full details.'}</div></div>
                        <div class="otc-med-fact"><span>Caution</span><div>${caution || 'See full details.'}</div></div>
                        <div class="otc-med-fact"><span>Use</span><div>${item.uses || '—'}</div></div>
                        <button type="button" class="otc-full-detail">Full details</button>
                    </div>`;
                const mainBtn = card.querySelector('.otc-med-main');
                const panel = card.querySelector('.otc-med-panel');
                const fullBtn = card.querySelector('.otc-full-detail');
                mainBtn.addEventListener('click', () => {
                    const open = card.classList.toggle('is-expanded');
                    mainBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
                    if (panel) panel.hidden = !open;
                    if (open) {
                        document.querySelectorAll('.otc-med-card.is-expanded').forEach((other) => {
                            if (other === card) return;
                            other.classList.remove('is-expanded');
                            const otherMain = other.querySelector('.otc-med-main');
                            const otherPanel = other.querySelector('.otc-med-panel');
                            if (otherMain) otherMain.setAttribute('aria-expanded', 'false');
                            if (otherPanel) otherPanel.hidden = true;
                        });
                    }
                });
                fullBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    showOTCDetail(item);
                });
                fragment.appendChild(card);
            });

            // Show "Show More" button if not searching and there are more items to show
            if (!isSearching && hiddenCount > 0) {
                const showMoreBtn = document.createElement('button');
                showMoreBtn.type = 'button';
                showMoreBtn.className = 'otc-more-btn';
                const nextBatch = Math.min(OTC_INCREMENT, hiddenCount);
                showMoreBtn.innerHTML = `<span>Show ${nextBatch} more</span><span class="otc-remaining">${hiddenCount} left</span>`;
                showMoreBtn.onclick = () => {
                    otcVisibleCount += OTC_INCREMENT;
                    renderOTCList('');
                };
                fragment.appendChild(showMoreBtn);
            }
            
            // Show "Show Less" button if showing more than initial amount
            if (!isSearching && otcVisibleCount > OTC_INCREMENT) {
                const showLessBtn = document.createElement('button');
                showLessBtn.type = 'button';
                showLessBtn.className = 'otc-less-btn';
                showLessBtn.textContent = 'Show less';
                showLessBtn.onclick = () => {
                    otcVisibleCount = OTC_INCREMENT;
                    renderOTCList('');
                    otcListEl.scrollIntoView({ behavior: 'auto', block: 'nearest' });
                };
                fragment.appendChild(showLessBtn);
            }
            
            // OPTIMIZATION: Use DocumentFragment to batch DOM updates
            otcListEl.innerHTML = '';
            otcListEl.appendChild(fragment);
        }

        function calcIV() {
            if (window.NursePathUIHelpers && typeof window.NursePathUIHelpers.calcIV === 'function') {
                return window.NursePathUIHelpers.calcIV();
            }
        }

        function calcBMI() {
            if (window.NursePathUIHelpers && typeof window.NursePathUIHelpers.calcBMI === 'function') {
                return window.NursePathUIHelpers.calcBMI();
            }
        }

        function calcAOGEDD() {
            if (window.NursePathUIHelpers && typeof window.NursePathUIHelpers.calcAOGEDD === 'function') {
                return window.NursePathUIHelpers.calcAOGEDD();
            }
        }

        function showPregnancyMilestones(currentWeeks, currentDays, calcDate, lmp) {
            if (window.NursePathUIHelpers && typeof window.NursePathUIHelpers.showPregnancyMilestones === 'function') {
                return window.NursePathUIHelpers.showPregnancyMilestones(currentWeeks, currentDays, calcDate, lmp);
            }
        }

        function showOTCDetail(item, opts) {
            if (window.NursePathUIHelpers && typeof window.NursePathUIHelpers.showOTCDetail === 'function') {
                return window.NursePathUIHelpers.showOTCDetail(item, opts);
            }
        }

        function hideOTCDetail(opts) {
            if (window.NursePathUIHelpers && typeof window.NursePathUIHelpers.hideOTCDetail === 'function') {
                return window.NursePathUIHelpers.hideOTCDetail(opts);
            }
        }

        async function copyOTCReference() {
            if (window.NursePathUIHelpers && typeof window.NursePathUIHelpers.copyOTCReference === 'function') {
                return window.NursePathUIHelpers.copyOTCReference();
            }
        }

        function switchOTCTab(tab) {
            if (window.NursePathUIHelpers && typeof window.NursePathUIHelpers.switchOTCTab === 'function') {
                return window.NursePathUIHelpers.switchOTCTab(tab);
            }
        }

        if (window.NPRef) window.NPRef.bindSearch(otcSearch);

        // OPTIMIZATION: Add 300ms debounce to search input for better performance
        otcSearch.addEventListener('input', (e) => {
            if (otcSearchDebounceTimer) {
                clearTimeout(otcSearchDebounceTimer);
            }
            otcSearchDebounceTimer = setTimeout(() => {
                renderOTCList(e.target.value);
                otcSearchDebounceTimer = null;
            }, OTC_SEARCH_DEBOUNCE_MS);
        });

        window.__nursepathBootApp = function () {
            if (!window.__nursepathAuthState || !window.__nursepathAuthState.authenticated || window.__nursepathAuthState.booted) {
                return;
            }
            renderOtcChips();
            renderOTCList('');
            if (typeof initLabRanges === 'function') initLabRanges();
            if (typeof initAbbreviations === 'function') initAbbreviations();
            if (typeof initSizes === 'function') initSizes();
            initVitalSignsLiveAnalysis();
            updateNpStatusMeta();
            window.addEventListener('online', updateNpStatusMeta);
            window.addEventListener('offline', updateNpStatusMeta);
            applyRoleVisibility();
            window.__nursepathAuthState.booted = true;
            window.__nursepathAuthState.pendingBoot = false;
            if (!hasTabAppInitLogged()) {
                trackUsageSafe('session', 'app_init', {
                    source: 'auth_boot'
                }, { minIntervalMs: 2000, rateKey: 'app_init_once_per_tab' });
                markTabAppInitLogged();
            }
        };

        if (window.__nursepathAuthState && window.__nursepathAuthState.pendingBoot) {
            window.__nursepathBootApp();
        }
